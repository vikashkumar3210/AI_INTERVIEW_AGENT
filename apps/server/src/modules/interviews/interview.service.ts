import { InterviewRepository } from './interview.repository';
import { QuestionRepository } from './question.repository';
import { InterviewSessionRepository } from './session.repository';
import { ApiError } from '../../utils/api-error';
import { IInterview } from '../../database/models/interview.model';
import { IQuestion } from '../../database/models/question.model';
import { IInterviewSession } from '../../database/models/interview-session.model';

export class InterviewService {
  constructor(
    private readonly interviewRepository: InterviewRepository,
    private readonly questionRepository: QuestionRepository,
    private readonly sessionRepository: InterviewSessionRepository
  ) {}

  public async createInterview(
    recruiterId: string,
    data: {
      candidateId: string;
      title: string;
      roleType: 'hr' | 'technical' | 'system_design' | 'coding';
      experienceLevel: 'junior' | 'mid' | 'senior' | 'lead';
      scheduledAt: Date;
      questions: Array<{
        text: string;
        expectedAnswer: string;
        category: 'technical' | 'hr' | 'system_design' | 'behavioral';
        difficulty: 'easy' | 'medium' | 'hard';
      }>;
    }
  ): Promise<{ interview: IInterview; questions: IQuestion[] }> {
    const interview = await this.interviewRepository.create({
      candidateId: data.candidateId as any,
      recruiterId: recruiterId as any,
      title: data.title,
      roleType: data.roleType,
      experienceLevel: data.experienceLevel,
      status: 'scheduled',
      scheduledAt: data.scheduledAt,
    });

    const questions: IQuestion[] = [];
    for (const q of data.questions) {
      const question = await this.questionRepository.create({
        interviewId: interview._id as any,
        text: q.text,
        expectedAnswer: q.expectedAnswer,
        category: q.category,
        difficulty: q.difficulty,
      });
      questions.push(question);
    }

    return { interview, questions };
  }

  public async getInterviewsForUser(userId: string, role: 'candidate' | 'recruiter' | 'admin'): Promise<IInterview[]> {
    if (role === 'recruiter') {
      return this.interviewRepository.findByRecruiter(userId);
    } else if (role === 'candidate') {
      return this.interviewRepository.findByCandidate(userId);
    } else {
      return this.interviewRepository.find({});
    }
  }

  public async getInterviewDetails(interviewId: string): Promise<{ interview: IInterview; questions: IQuestion[] }> {
    const interview = await this.interviewRepository.findById(interviewId);
    if (!interview) {
      throw ApiError.notFound('Interview not found.');
    }

    const questions = await this.questionRepository.findByInterviewId(interviewId);
    return { interview, questions };
  }

  public async startInterviewSession(interviewId: string): Promise<{ interview: IInterview; session: IInterviewSession }> {
    const interview = await this.interviewRepository.findById(interviewId);
    if (!interview) {
      throw ApiError.notFound('Interview not found.');
    }

    if (interview.status === 'completed') {
      throw ApiError.badRequest('Interview is already completed.');
    }

    if (interview.status === 'scheduled') {
      interview.status = 'in_progress';
      await interview.save();
    }

    let session = await this.sessionRepository.findActiveSessionByInterviewId(interviewId);
    if (!session) {
      session = await this.sessionRepository.create({
        interviewId: interview._id as any,
        status: 'active',
        startedAt: new Date(),
      });
    }

    return { interview, session };
  }
}
export default InterviewService;
