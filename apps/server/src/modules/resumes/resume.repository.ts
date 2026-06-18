import { BaseRepository } from '../../database/base.repository';
import { Resume, IResume } from '../../database/models/resume.model';

export class ResumeRepository extends BaseRepository<IResume> {
  constructor() {
    super(Resume);
  }

  public async findByCandidateId(candidateId: string): Promise<IResume[]> {
    return this.model.find({ candidateId }).sort({ createdAt: -1 }).exec();
  }
}
export default ResumeRepository;
