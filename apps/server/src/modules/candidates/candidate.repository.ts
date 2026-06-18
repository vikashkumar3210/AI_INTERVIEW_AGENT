import { BaseRepository } from '../../database/base.repository';
import { CandidateProfile, ICandidateProfile } from '../../database/models/candidate-profile.model';

export class CandidateRepository extends BaseRepository<ICandidateProfile> {
  constructor() {
    super(CandidateProfile);
  }

  public async findByUserId(userId: string): Promise<ICandidateProfile | null> {
    return this.model.findOne({ userId }).exec();
  }
}
export default CandidateRepository;
