import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth';
import { ResumeService } from './resume.service';
import { ApiError } from '../../utils/api-error';

export class ResumeController {
  constructor(private readonly resumeService: ResumeService) {}

  public uploadResume = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.file) {
        throw ApiError.badRequest('No resume file was uploaded.');
      }

      const candidateId = req.user!.userId;
      const resume = await this.resumeService.uploadResume(
        candidateId,
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );

      res.status(201).json({
        message: 'Resume uploaded and enqueued for parsing successfully.',
        resume,
      });
    } catch (error) {
      next(error);
    }
  };

  public getResumes = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const candidateId = req.user!.userId;
      const resumes = await this.resumeService.getResumesByCandidate(candidateId);
      res.status(200).json(resumes);
    } catch (error) {
      next(error);
    }
  };

  public getResumeById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const resume = await this.resumeService.getResumeById(req.params.id as string);
      
      if (req.user!.role === 'candidate' && resume.candidateId.toString() !== req.user!.userId) {
        throw ApiError.forbidden('You do not have permission to view this resume.');
      }

      res.status(200).json(resume);
    } catch (error) {
      next(error);
    }
  };
}
export default ResumeController;
