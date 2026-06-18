import http from 'http';
import { Server, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/token';
import { CandidateProfile } from '../database/models/candidate-profile.model';
import { Question } from '../database/models/question.model';
import { Interview } from '../database/models/interview.model';
import { InterviewSession } from '../database/models/interview-session.model';
import { Transcript, ITranscript } from '../database/models/transcript.model';
import { AiOrchestrator } from '../services/ai-orchestrator';
import { HumanMessage, AIMessage, BaseMessage } from '@langchain/core/messages';
import { logger } from '../config/logger';
import { Queue } from 'bullmq';
import { getRedisClient } from '../config/redis';
import { envs } from '../config/envs';

export const initSocket = (server: http.Server) => {
  const io = new Server(server, {
    cors: {
      origin: '*',
      credentials: true,
    },
  });

  // Instantiate LangGraph AI Orchestrator
  const aiOrchestrator = new AiOrchestrator();

  // BullMQ report queue
  let reportQueue: Queue | null = null;
  if (envs.NODE_ENV !== 'test') {
    reportQueue = new Queue('report-generator', {
      connection: getRedisClient() as any,
    });
  }

  // Socket authentication middleware
  io.use((socket: Socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }
      const decoded = verifyAccessToken(token);
      (socket as any).user = decoded;
      next();
    } catch (err) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user;
    logger.info(`🔌 Socket connected: ${socket.id} (User: ${user.userId}, Role: ${user.role})`);

    let activeInterviewId: string | null = null;
    let activeSessionId: string | null = null;

    // Join room / initialize session
    socket.on('join-interview', async (data: { interviewId: string; sessionId: string }) => {
      try {
        const { interviewId, sessionId } = data;
        const interview = await Interview.findById(interviewId);
        if (!interview) {
          socket.emit('error', { message: 'Interview not found' });
          return;
        }

        if (user.role === 'candidate' && interview.candidateId.toString() !== user.userId) {
          socket.emit('error', { message: 'Unauthorized access to this interview' });
          return;
        }

        const session = await InterviewSession.findById(sessionId);
        if (!session) {
          socket.emit('error', { message: 'Session not found' });
          return;
        }

        activeInterviewId = interviewId;
        activeSessionId = sessionId;

        session.socketId = socket.id;
        session.status = 'active';
        await session.save();

        socket.join(`interview:${interviewId}`);
        socket.join(`session:${sessionId}`);

        socket.emit('joined', { interviewId, sessionId, message: 'Successfully joined real-time session.' });
        logger.info(`👥 User joined interview room: interview:${interviewId}, session:${sessionId}`);
      } catch (err: any) {
        socket.emit('error', { message: err.message });
      }
    });

    // Helper to generate AI response using LangGraph orchestrator
    const generateAIInterviewerResponse = async () => {
      try {
        const apiKey = envs.OPENROUTER_API_KEY;
        const hasValidKey = apiKey && apiKey !== 'your_openrouter_api_key_here';
        const deepgramApiKey = envs.DEEPGRAM_API_KEY;
        const hasDeepgramKey = deepgramApiKey && deepgramApiKey !== 'your_deepgram_api_key_here';

        let aiResponseText = '';

        if (hasValidKey) {
          try {
            // Load Interview details
            const interview = await Interview.findById(activeInterviewId);
            const candidateProfile = interview 
              ? await CandidateProfile.findOne({ userId: interview.candidateId })
              : null;
            const customQuestions = await Question.find({ interviewId: activeInterviewId });

            // Load Transcripts history for the session (chronological order)
            const transcripts = await Transcript.find({ sessionId: activeSessionId })
              .sort({ timestamp: 1 })
              .exec();

            // Prepare candidate profile text
            const profileText = candidateProfile
              ? `Skills: ${candidateProfile.skills.join(', ')}\nExperience: ${JSON.stringify(candidateProfile.experience)}\nEducation: ${JSON.stringify(candidateProfile.education)}\nProjects: ${JSON.stringify(candidateProfile.projects)}`
              : 'Not provided';

            // Prepare custom questions list
            const questionsText = customQuestions.length > 0
              ? customQuestions.map((q, i) => `${i + 1}. [${q.category.toUpperCase()}] ${q.text} (Difficulty: ${q.difficulty})`).join('\n')
              : 'None scheduled. Please formulate role-relevant technical and behavioral questions.';

            // Map transcripts to LangChain BaseMessage classes for LangGraph
            const messages: BaseMessage[] = [];
            transcripts.forEach((t: ITranscript) => {
              if (t.speaker === 'candidate') {
                messages.push(new HumanMessage(t.text));
              } else {
                messages.push(new AIMessage(t.text));
              }
            });

            // Call LangGraph AI Orchestrator
            logger.info('🧠 Executing LangGraph AI Orchestrator to generate response...');
            aiResponseText = await aiOrchestrator.getNextResponse({
              messages,
              roleType: interview?.roleType || 'technical',
              experienceLevel: interview?.experienceLevel || 'mid',
              profileText,
              customQuestions: questionsText,
            });
          } catch (llmErr) {
            logger.error(llmErr, '❌ LangGraph AI Orchestration failed. Falling back to default responses.');
          }
        }

        // Fallback to simulated responses if no key or API call fails
        if (!aiResponseText) {
          const aiResponses = [
            "Interesting. Can you tell me more about the trade-offs you considered in that approach?",
            "That makes sense. How would you design this to be highly available and handle sudden traffic spikes?",
            "Understood. Let's move on: how do you typically manage state in complex applications?",
            "Excellent. What is your preferred strategy for database indexing and optimization?",
          ];
          aiResponseText = aiResponses[Math.floor(Math.random() * aiResponses.length)];
        }

        // Generate audio from Deepgram TTS if key is available
        let audioBase64: string | null = null;
        if (hasDeepgramKey && aiResponseText) {
          try {
            logger.info('🔊 Generating AI speech via Deepgram Speak API...');
            const ttsResponse = await fetch('https://api.deepgram.com/v1/speak?model=aura-asteria-en', {
              method: 'POST',
              headers: {
                'Authorization': `Token ${deepgramApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ text: aiResponseText }),
            });

            if (ttsResponse.ok) {
              const audioBuffer = await ttsResponse.arrayBuffer();
              audioBase64 = Buffer.from(audioBuffer).toString('base64');
              logger.info('🔊 Successfully generated AI speech audio from Deepgram Speak');
            } else {
              const errText = await ttsResponse.text();
              logger.error(`❌ Deepgram TTS failed: ${ttsResponse.status} - ${errText}`);
            }
          } catch (ttsErr) {
            logger.error(ttsErr, '❌ Error calling Deepgram TTS API:');
          }
        }

        // Save AI interviewer response in transcripts
        await Transcript.create({
          sessionId: activeSessionId as any,
          speaker: 'interviewer',
          text: aiResponseText,
          timestamp: new Date(),
        });

        // Stream response back to candidate
        io.to(`session:${activeSessionId}`).emit('interviewer-message', {
          text: aiResponseText,
          audio: audioBase64 ? `data:audio/mp3;base64,${audioBase64}` : null,
        });

        // Broadcast to all watchers
        io.to(`interview:${activeInterviewId}`).emit('transcript-update', {
          speaker: 'interviewer',
          text: aiResponseText,
        });
      } catch (respErr: any) {
        logger.error(respErr, '❌ Error generating AI Interviewer response:');
      }
    };

    // Real-time Text messaging / Chat responses
    socket.on('candidate-message', async (data: { text: string }) => {
      try {
        if (!activeSessionId || !activeInterviewId) {
          socket.emit('error', { message: 'No active session joined' });
          return;
        }

        // Save candidate message in transcripts
        await Transcript.create({
          sessionId: activeSessionId as any,
          speaker: 'candidate',
          text: data.text,
          timestamp: new Date(),
        });

        // Broadcast user speech transcript to recruiter room if they are watching
        socket.to(`interview:${activeInterviewId}`).emit('transcript-update', {
          speaker: 'candidate',
          text: data.text,
        });

        // Generate response using LangGraph orchestrator
        await generateAIInterviewerResponse();

      } catch (err: any) {
        socket.emit('error', { message: err.message });
      }
    });

    // Real-time Audio transcription pipeline (Deepgram Nova-2 + LangGraph)
    socket.on('candidate-audio', async (data: { audio: string }) => {
      try {
        if (!activeSessionId || !activeInterviewId) {
          socket.emit('error', { message: 'No active session joined' });
          return;
        }

        const base64Audio = data.audio.split(';base64,').pop();
        if (!base64Audio) {
          socket.emit('error', { message: 'Invalid audio data format' });
          return;
        }
        const audioBuffer = Buffer.from(base64Audio, 'base64');

        const deepgramApiKey = envs.DEEPGRAM_API_KEY;
        const hasDeepgramKey = deepgramApiKey && deepgramApiKey !== 'your_deepgram_api_key_here';

        let transcriptText = '';

        if (hasDeepgramKey) {
          try {
            logger.info('🎤 Sending candidate audio chunk to Deepgram for transcription...');
            const response = await fetch('https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true', {
              method: 'POST',
              headers: {
                'Authorization': `Token ${deepgramApiKey}`,
                'Content-Type': 'audio/webm',
              },
              body: audioBuffer,
            });

            if (!response.ok) {
              const errText = await response.text();
              throw new Error(`Deepgram API failed: ${response.status} - ${errText}`);
            }

            const resultJson = (await response.json()) as any;
            transcriptText = resultJson.results?.channels[0]?.alternatives[0]?.transcript || '';
            logger.info(`📝 Deepgram Transcript: "${transcriptText}"`);
          } catch (dgErr) {
            logger.error(dgErr, '❌ Deepgram transcription failed. Falling back.');
            socket.emit('error', { message: 'Voice transcription failed. Please try typing your response.' });
            return;
          }
        } else {
          logger.warn('⚠️ DEEPGRAM_API_KEY is not configured. Audio transcription disabled.');
          socket.emit('error', { message: 'Voice transcription is disabled (API key missing). Please type your response.' });
          return;
        }

        if (!transcriptText.trim()) {
          socket.emit('error', { message: "Could not recognize any speech. Please try speaking clearly or typing your response." });
          return;
        }

        // Send transcribed text back to the client immediately so they see it in their console
        socket.emit('candidate-audio-transcribed', { text: transcriptText });

        // Save transcribed candidate message in transcripts
        await Transcript.create({
          sessionId: activeSessionId as any,
          speaker: 'candidate',
          text: transcriptText,
          timestamp: new Date(),
        });

        // Broadcast to recruiter rooms
        socket.to(`interview:${activeInterviewId}`).emit('transcript-update', {
          speaker: 'candidate',
          text: transcriptText,
        });

        // Generate response using LangGraph orchestrator
        await generateAIInterviewerResponse();

      } catch (err: any) {
        socket.emit('error', { message: err.message });
      }
    });

    // WebRTC peer-to-peer signaling relays
    socket.on('rtc-offer', (data: { sdp: any; targetSessionId: string }) => {
      socket.to(`session:${data.targetSessionId}`).emit('rtc-offer', { sdp: data.sdp, fromSocketId: socket.id });
    });

    socket.on('rtc-answer', (data: { sdp: any; targetSessionId: string }) => {
      socket.to(`session:${data.targetSessionId}`).emit('rtc-answer', { sdp: data.sdp, fromSocketId: socket.id });
    });

    socket.on('rtc-ice-candidate', (data: { candidate: any; targetSessionId: string }) => {
      socket.to(`session:${data.targetSessionId}`).emit('rtc-ice-candidate', { candidate: data.candidate, fromSocketId: socket.id });
    });

    // Finish Interview
    socket.on('finish-interview', async () => {
      try {
        if (!activeSessionId || !activeInterviewId) {
          socket.emit('error', { message: 'No active session joined' });
          return;
        }

        const session = await InterviewSession.findById(activeSessionId);
        if (session) {
          session.status = 'finished';
          session.endedAt = new Date();
          await session.save();
        }

        // Trigger BullMQ report generation worker
        if (reportQueue) {
          await reportQueue.add('generate-report', {
            interviewId: activeInterviewId,
          });
          logger.info(`🚀 Enqueued report generation for interview ${activeInterviewId}`);
        }

        io.to(`session:${activeSessionId}`).emit('interview-finished', {
          message: 'The interview has ended. Evaluation and feedback report are now processing.',
        });
      } catch (err: any) {
        socket.emit('error', { message: err.message });
      }
    });

    // Disconnect handler
    socket.on('disconnect', async () => {
      logger.info(`🔌 Socket disconnected: ${socket.id}`);
      if (activeSessionId) {
        try {
          const session = await InterviewSession.findById(activeSessionId);
          if (session && session.status === 'active') {
            session.status = 'disconnected';
            await session.save();
          }
        } catch (err: any) {
          logger.error(err, '❌ Error updating session status on disconnect:');
        }
      }
    });
  });

  return io;
};
export default initSocket;
