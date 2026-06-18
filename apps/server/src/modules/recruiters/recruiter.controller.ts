import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth';
import { RecruiterService } from './recruiter.service';
import { User } from '../../database/models/user.model';

export class RecruiterController {
  constructor(private readonly recruiterService: RecruiterService) {}

  public getProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const profile = await this.recruiterService.getProfile(userId);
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
      const profile = await this.recruiterService.updateProfile(userId, req.body);
      res.status(200).json({
        message: 'Profile updated successfully.',
        profile,
      });
    } catch (error) {
      next(error);
    }
  };

  public getCandidates = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const candidates = await User.find({ role: 'candidate' }, { email: 1, _id: 1 }).exec();
      res.status(200).json(candidates);
    } catch (error) {
      next(error);
    }
  };
}
export default RecruiterController;
