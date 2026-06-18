import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth';
import { CandidateService } from './candidate.service';

export class CandidateController {
  constructor(private readonly candidateService: CandidateService) {}

  public getProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const profile = await this.candidateService.getProfile(userId);
      res.status(200).json(profile);
    } catch (error) {
      next(error);
    }
  };

  public updateProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const profile = await this.candidateService.updateProfile(userId, req.body);
      res.status(200).json({
        message: 'Profile updated successfully.',
        profile,
      });
    } catch (error) {
      next(error);
    }
  };
}
export default CandidateController;
