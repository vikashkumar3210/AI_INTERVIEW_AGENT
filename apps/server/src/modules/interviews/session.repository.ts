import { BaseRepository } from '../../database/base.repository';
import { InterviewSession, IInterviewSession } from '../../database/models/interview-session.model';

export class InterviewSessionRepository extends BaseRepository<IInterviewSession> {
  constructor() {
    super(InterviewSession);
  }

  public async findActiveSessionByInterviewId(interviewId: string): Promise<IInterviewSession | null> {
    return this.model.findOne({ interviewId, status: 'active' }).exec();
  }

  public async findBySocketId(socketId: string): Promise<IInterviewSession | null> {
    return this.model.findOne({ socketId }).exec();
  }
}
export default InterviewSessionRepository;
