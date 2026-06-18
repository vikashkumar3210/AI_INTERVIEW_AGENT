import { BaseRepository } from '../../database/base.repository';
import { Interview, IInterview } from '../../database/models/interview.model';

export class InterviewRepository extends BaseRepository<IInterview> {
  constructor() {
    super(Interview);
  }

  public async findByCandidate(candidateId: string): Promise<IInterview[]> {
    return this.model.find({ candidateId }).sort({ scheduledAt: -1 }).exec();
  }

  public async findByRecruiter(recruiterId: string): Promise<IInterview[]> {
    return this.model.find({ recruiterId }).sort({ scheduledAt: -1 }).exec();
  }
}
export default InterviewRepository;
