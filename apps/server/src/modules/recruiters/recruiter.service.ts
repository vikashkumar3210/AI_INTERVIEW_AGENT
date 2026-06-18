import { RecruiterRepository } from './recruiter.repository';
import { ApiError } from '../../utils/api-error';
import { IRecruiterProfile } from '../../database/models/recruiter-profile.model';

export class RecruiterService {
  constructor(private readonly recruiterRepository: RecruiterRepository) {}

  public async getProfile(userId: string): Promise<IRecruiterProfile> {
    const profile = await this.recruiterRepository.findByUserId(userId);
    if (!profile) {
      throw ApiError.notFound('Recruiter profile not found.');
    }
    return profile;
  }

  public async updateProfile(userId: string, data: Partial<IRecruiterProfile>): Promise<IRecruiterProfile> {
    const profile = await this.recruiterRepository.findByUserId(userId);
    if (!profile) {
      throw ApiError.notFound('Recruiter profile not found.');
    }

    if (data.company !== undefined) profile.company = data.company;
    if (data.position !== undefined) profile.position = data.position;

    await profile.save();
    return profile;
  }
}
export default RecruiterService;
