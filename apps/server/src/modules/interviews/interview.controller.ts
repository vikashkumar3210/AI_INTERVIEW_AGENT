import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth';
import { InterviewService } from './interview.service';
import { ApiError } from '../../utils/api-error';

export class InterviewController {
  constructor(private readonly interviewService: InterviewService) {}

  public createInterview = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const recruiterId = req.user!.userId;
      const { interview, questions } = await this.interviewService.createInterview(recruiterId, req.body);
      res.status(201).json({
        message: 'Interview scheduled successfully.',
        interview,
        questions,
      });
    } catch (error) {
      next(error);
    }
  };

  public getInterviews = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const role = req.user!.role;
      const interviews = await this.interviewService.getInterviewsForUser(userId, role);
      res.status(200).json(interviews);
    } catch (error) {
      next(error);
    }
  };

  public getInterviewById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { interview, questions } = await this.interviewService.getInterviewDetails(req.params.id as string);

      if (req.user!.role === 'candidate' && interview.candidateId.toString() !== req.user!.userId) {
        throw ApiError.forbidden('You do not have permission to view this interview.');
      }
      if (req.user!.role === 'recruiter' && interview.recruiterId.toString() !== req.user!.userId) {
        throw ApiError.forbidden('You do not have permission to view this interview.');
      }

      res.status(200).json({ interview, questions });
    } catch (error) {
      next(error);
    }
  };

  public startInterview = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { interview, session } = await this.interviewService.startInterviewSession(req.params.id as string);

      if (interview.candidateId.toString() !== req.user!.userId) {
        throw ApiError.forbidden('Only the designated candidate can start this interview.');
      }

      res.status(200).json({
        message: 'Interview session active.',
        interview,
        session,
      });
    } catch (error) {
      next(error);
    }
  };
}
export default InterviewController;
