import { CandidateRepository } from './candidate.repository';
import { ApiError } from '../../utils/api-error';
import { ICandidateProfile } from '../../database/models/candidate-profile.model';

export class CandidateService {
  constructor(private readonly candidateRepository: CandidateRepository) {}

  public async getProfile(userId: string): Promise<ICandidateProfile> {
    const profile = await this.candidateRepository.findByUserId(userId);
    if (!profile) {
      throw ApiError.notFound('Candidate profile not found.');
    }
    return profile;
  }

  public async updateProfile(userId: string, data: Partial<ICandidateProfile>): Promise<ICandidateProfile> {
    const profile = await this.candidateRepository.findByUserId(userId);
    if (!profile) {
      throw ApiError.notFound('Candidate profile not found.');
    }

    if (data.skills !== undefined) profile.skills = data.skills;
    if (data.experience !== undefined) profile.experience = data.experience as any;
    if (data.education !== undefined) profile.education = data.education as any;
    if (data.projects !== undefined) profile.projects = data.projects as any;
    if (data.certifications !== undefined) profile.certifications = data.certifications;

    await profile.save();
    return profile;
  }
}
export default CandidateService;
