import fs from 'fs';
import path from 'path';
import { envs } from '../../config/envs';
import { ResumeRepository } from './resume.repository';
import { IResume } from '../../database/models/resume.model';
import { ApiError } from '../../utils/api-error';
import { Queue } from 'bullmq';
import { getRedisClient } from '../../config/redis';

export class ResumeService {
  private resumeQueue: Queue | null = null;

  constructor(private readonly resumeRepository: ResumeRepository) {
    if (envs.NODE_ENV !== 'test') {
      this.resumeQueue = new Queue('resume-parser', {
        connection: getRedisClient() as any,
      });
    }
  }

  public async uploadResume(
    candidateId: string,
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string
  ): Promise<IResume> {
    if (mimeType !== 'application/pdf') {
      throw ApiError.badRequest('Only PDF files are allowed.');
    }

    const uploadDir = path.join(__dirname, '../../../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    // Use clean safe name for flat uploads directory
    const safeName = `${candidateId}-${Date.now()}-${path.basename(fileName)}`;
    const fileKey = path.join(uploadDir, safeName);
    fs.writeFileSync(fileKey, fileBuffer);

    const resume = await this.resumeRepository.create({
      candidateId: candidateId as any,
      fileKey,
      fileName,
      status: 'pending',
    });

    if (this.resumeQueue) {
      await this.resumeQueue.add('parse-resume', {
        resumeId: resume._id.toString(),
        fileKey,
        fileName,
      });
    }

    return resume;
  }

  public async getResumesByCandidate(candidateId: string): Promise<IResume[]> {
    return this.resumeRepository.findByCandidateId(candidateId);
  }

  public async getResumeById(resumeId: string): Promise<IResume> {
    const resume = await this.resumeRepository.findById(resumeId);
    if (!resume) {
      throw ApiError.notFound('Resume not found.');
    }
    return resume;
  }
}
export default ResumeService;
