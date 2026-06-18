import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth';
import { ReportService } from './report.service';
import { InterviewRepository } from '../interviews/interview.repository';
import { ApiError } from '../../utils/api-error';
import { InterviewSession } from '../../database/models/interview-session.model';
import { Transcript } from '../../database/models/transcript.model';

export class ReportController {
  constructor(
    private readonly reportService: ReportService,
    private readonly interviewRepository: InterviewRepository
  ) {}

  public getReportByInterview = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const interviewId = req.params.interviewId as string;
      const interview = await this.interviewRepository.findById(interviewId);
      if (!interview) {
        throw ApiError.notFound('Interview not found.');
      }

      if (req.user!.role === 'candidate' && interview.candidateId.toString() !== req.user!.userId) {
        throw ApiError.forbidden('You do not have permission to view this report.');
      }
      if (req.user!.role === 'recruiter' && interview.recruiterId.toString() !== req.user!.userId) {
        throw ApiError.forbidden('You do not have permission to view this report.');
      }

      const reportData = await this.reportService.getReport(interviewId);
      
      const sessions = await InterviewSession.find({ interviewId });
      const sessionIds = sessions.map(s => s._id);
      const transcripts = await Transcript.find({ sessionId: { $in: sessionIds } }).sort({ timestamp: 1 }).exec();

      res.status(200).json({
        ...reportData,
        transcripts,
      });
    } catch (error) {
      next(error);
    }
  };
}
export default ReportController;
