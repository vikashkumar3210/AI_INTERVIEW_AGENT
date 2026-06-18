import { BaseRepository } from '../../database/base.repository';
import { RecruiterProfile, IRecruiterProfile } from '../../database/models/recruiter-profile.model';

export class RecruiterRepository extends BaseRepository<IRecruiterProfile> {
  constructor() {
    super(RecruiterProfile);
  }

  public async findByUserId(userId: string): Promise<IRecruiterProfile | null> {
    return this.model.findOne({ userId }).exec();
  }
}
export default RecruiterRepository;
