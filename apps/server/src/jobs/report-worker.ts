import { Worker, Job } from 'bullmq';
import { getRedisClient } from '../config/redis';
import { Interview } from '../database/models/interview.model';
import { InterviewSession } from '../database/models/interview-session.model';
import { Transcript } from '../database/models/transcript.model';
import { Evaluation } from '../database/models/evaluation.model';
import { Report } from '../database/models/report.model';
import { Question } from '../database/models/question.model';
import { logger } from '../config/logger';
import { envs } from '../config/envs';

export const initReportWorker = () => {
  const connection = getRedisClient() as any;

  const worker = new Worker(
    'report-generator',
    async (job: Job) => {
      const { interviewId } = job.data;
      logger.info(`📊 Generating report for interview ${interviewId}...`);

      const interview = await Interview.findById(interviewId);
      if (!interview) {
        throw new Error(`Interview ${interviewId} not found`);
      }

      try {
        const sessions = await InterviewSession.find({ interviewId });
        const sessionIds = sessions.map(s => s._id);

        const transcripts = await Transcript.find({ sessionId: { $in: sessionIds } })
          .sort({ timestamp: 1 })
          .exec();

        let conversationText = '';
        transcripts.forEach(t => {
          conversationText += `[${t.speaker.toUpperCase()}]: ${t.text}\n`;
        });

        const wordCount = transcripts.reduce((acc, t) => acc + t.text.split(' ').length, 0);
        const candidateSpeechCount = transcripts.filter(t => t.speaker === 'candidate').length;

        const apiKey = envs.OPENROUTER_API_KEY;
        const hasValidKey = apiKey && apiKey !== 'your_openrouter_api_key_here';

        let parsedEval: any = null;

        if (hasValidKey && transcripts.length > 0) {
          try {
            const customQuestions = await Question.find({ interviewId });
            const questionsText = customQuestions.length > 0
              ? customQuestions.map((q, i) => `${i + 1}. [${q.category.toUpperCase()}] ${q.text}`).join('\n')
              : 'None scheduled.';

            const evaluationPrompt = `You are an expert technical interviewer and talent assessor.
Your task is to analyze the transcripts of a completed technical job interview and generate a structured evaluation report.

Target Position: ${interview.title}
Role Type: ${interview.roleType}
Experience Level: ${interview.experienceLevel}

Predefined Questions:
${questionsText}

Interview Transcripts Log:
${conversationText}

Perform a thorough review of the candidate's answers and generate scores (1 to 10 scale) along with constructive feedback for these 5 categories:
1. technical_skills
2. communication
3. confidence
4. problem_solving
5. behavioral_traits

Output a single JSON object. Ensure the format matches the JSON schema precisely:
{
  "technical_skills": { "score": number, "feedback": "string" },
  "communication": { "score": number, "feedback": "string" },
  "confidence": { "score": number, "feedback": "string" },
  "problem_solving": { "score": number, "feedback": "string" },
  "behavioral_traits": { "score": number, "feedback": "string" },
  "strengths": ["string", "string"],
  "weaknesses": ["string", "string"],
  "hiringRecommendation": "strong_hire" | "hire" | "no_hire" | "strong_no_hire",
  "detailedFeedback": "string"
}

Rules:
1. Return the raw JSON object ONLY. Do not wrap in markdown tags (no \`\`\`json blocks).
2. Scores must be integers between 1 and 10.
3. Be fair, rigorous, and extract feedback directly based on candidate's answers in transcripts.
4. Ensure the JSON is valid and parsable.`;

            const model = envs.OPENROUTER_MODEL || 'google/gemini-2.5-flash:free';
            logger.info(`🤖 Calling OpenRouter to evaluate transcripts using model ${model}...`);

            const apiResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'HTTP-Referer': 'https://github.com/civilguruji/Ai-Interview-Agent',
                'X-Title': 'AI Interview Agent',
              },
              body: JSON.stringify({
                model,
                messages: [
                  { role: 'user', content: evaluationPrompt }
                ],
              }),
            });

            if (!apiResponse.ok) {
              const errText = await apiResponse.text();
              throw new Error(`OpenRouter API failed: ${apiResponse.status} - ${errText}`);
            }

            const dataJson = (await apiResponse.json()) as any;
            const content = dataJson?.choices?.[0]?.message?.content;
            if (content) {
              let cleanedContent = content.trim();
              if (cleanedContent.startsWith('```json')) {
                cleanedContent = cleanedContent.substring(7);
              } else if (cleanedContent.startsWith('```')) {
                cleanedContent = cleanedContent.substring(3);
              }
              if (cleanedContent.endsWith('```')) {
                cleanedContent = cleanedContent.substring(0, cleanedContent.length - 3);
              }
              cleanedContent = cleanedContent.trim();
              parsedEval = JSON.parse(cleanedContent);
            }
          } catch (evalErr) {
            logger.error(evalErr, '❌ OpenRouter API call failed during report generation. Falling back to mock generator.');
          }
        }

        let overallScore = 7.0;
        let strengths = ['Good baseline understanding of role requirements.', 'Engaged actively in conversation.'];
        let weaknesses = ['Could elaborate further with technical implementation examples.'];
        let hiringRecommendation: 'strong_hire' | 'hire' | 'no_hire' | 'strong_no_hire' = 'hire';
        let detailedFeedback = `The candidate completed the interview session. He/she stayed interactive and responded to technical topics. Overall score default fallback is 7.0/10.`;
        
        let finalCategories: Array<{ category: 'technical_skills' | 'communication' | 'confidence' | 'problem_solving' | 'behavioral_traits', score: number, feedback: string }> = [];

        if (parsedEval) {
          // Use AI generated evaluation
          const getValidScore = (val: any) => {
            const num = Number(val);
            return isNaN(num) ? 7 : Math.min(Math.max(Math.round(num), 1), 10);
          };

          finalCategories = [
            {
              category: 'technical_skills',
              score: getValidScore(parsedEval.technical_skills?.score),
              feedback: parsedEval.technical_skills?.feedback || 'Demonstrates understanding of core technologies.',
            },
            {
              category: 'communication',
              score: getValidScore(parsedEval.communication?.score),
              feedback: parsedEval.communication?.feedback || 'Articulates technical choices effectively.',
            },
            {
              category: 'confidence',
              score: getValidScore(parsedEval.confidence?.score),
              feedback: parsedEval.confidence?.feedback || 'Answers confidently under pressure.',
            },
            {
              category: 'problem_solving',
              score: getValidScore(parsedEval.problem_solving?.score),
              feedback: parsedEval.problem_solving?.feedback || 'Structured troubleshooting approach.',
            },
            {
              category: 'behavioral_traits',
              score: getValidScore(parsedEval.behavioral_traits?.score),
              feedback: parsedEval.behavioral_traits?.feedback || 'Good collaborative mindset.',
            },
          ];

          const totalScore = finalCategories.reduce((sum, c) => sum + c.score, 0);
          overallScore = Math.round((totalScore / finalCategories.length) * 10) / 10;
          strengths = Array.isArray(parsedEval.strengths) && parsedEval.strengths.length > 0 ? parsedEval.strengths : strengths;
          weaknesses = Array.isArray(parsedEval.weaknesses) && parsedEval.weaknesses.length > 0 ? parsedEval.weaknesses : weaknesses;
          detailedFeedback = parsedEval.detailedFeedback || detailedFeedback;
          
          if (['strong_hire', 'hire', 'no_hire', 'strong_no_hire'].includes(parsedEval.hiringRecommendation)) {
            hiringRecommendation = parsedEval.hiringRecommendation;
          } else {
            if (overallScore >= 8.5) hiringRecommendation = 'strong_hire';
            else if (overallScore < 6) hiringRecommendation = 'no_hire';
            else if (overallScore < 4) hiringRecommendation = 'strong_no_hire';
          }
        } else {
          // Use mock fallback
          let mockTechnicalScore = 7;
          let mockCommunicationScore = 8;
          let mockConfidenceScore = 7;
          let mockProblemSolvingScore = 6;
          let mockBehavioralScore = 8;

          if (wordCount > 500) {
            mockTechnicalScore = 8;
            mockProblemSolvingScore = 8;
          }
          if (candidateSpeechCount > 10) {
            mockConfidenceScore = 9;
            mockCommunicationScore = 9;
          }

          finalCategories = [
            {
              category: 'technical_skills',
              score: mockTechnicalScore,
              feedback: 'Demonstrates good foundational knowledge of software architectures and coding practices.',
            },
            {
              category: 'communication',
              score: mockCommunicationScore,
              feedback: 'Candidate speaks clearly, structure answers well, and demonstrates effective listening skills.',
            },
            {
              category: 'confidence',
              score: mockConfidenceScore,
              feedback: 'Maintains composure under technical questions and speaks confidently about past experience.',
            },
            {
              category: 'problem_solving',
              score: mockProblemSolvingScore,
              feedback: 'Demonstrates a structured approach to troubleshooting, though could expand on trade-off analysis.',
            },
            {
              category: 'behavioral_traits',
              score: mockBehavioralScore,
              feedback: 'Aligned with collaborative working environments and shows positive team-first attitudes.',
            },
          ];

          const totalScore = finalCategories.reduce((sum, c) => sum + c.score, 0);
          overallScore = Math.round((totalScore / finalCategories.length) * 10) / 10;
          
          if (overallScore >= 8.5) hiringRecommendation = 'strong_hire';
          else if (overallScore < 6) hiringRecommendation = 'no_hire';
          else if (overallScore < 4) hiringRecommendation = 'strong_no_hire';
        }

        await Evaluation.deleteMany({ interviewId });

        for (const cat of finalCategories) {
          await Evaluation.create({
            interviewId: interview._id as any,
            score: cat.score,
            category: cat.category,
            feedback: cat.feedback,
          });
        }

        await Report.findOneAndDelete({ interviewId });

        await Report.create({
          interviewId: interview._id as any,
          overallScore,
          strengths,
          weaknesses,
          hiringRecommendation,
          detailedFeedback,
        });

        interview.status = 'completed';
        await interview.save();

        logger.info(`✅ Successfully generated report for interview ${interviewId}`);
      } catch (err: any) {
        logger.error(err, `❌ Failed to generate report for interview ${interviewId}:`);
        throw err;
      }
    },
    { connection }
  );

  worker.on('failed', (job, err) => {
    logger.error(`❌ Job ${job?.id} failed with error: ${err.message}`);
  });

  return worker;
};
export default initReportWorker;
