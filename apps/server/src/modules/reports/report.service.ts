import { ReportRepository } from './report.repository';
import { EvaluationRepository } from './evaluation.repository';
import { InterviewRepository } from '../interviews/interview.repository';
import { ApiError } from '../../utils/api-error';
import { IReport } from '../../database/models/report.model';
import { IEvaluation } from '../../database/models/evaluation.model';

export class ReportService {
  constructor(
    private readonly reportRepository: ReportRepository,
    private readonly evaluationRepository: EvaluationRepository,
    private readonly interviewRepository: InterviewRepository
  ) {}

  public async getReport(interviewId: string): Promise<{ report: IReport; evaluations: IEvaluation[] }> {
    const interview = await this.interviewRepository.findById(interviewId);
    if (!interview) {
      throw ApiError.notFound('Interview not found.');
    }

    const report = await this.reportRepository.findByInterviewId(interviewId);
    if (!report) {
      throw ApiError.notFound('Report is not generated yet. The interview may still be in progress or pending evaluation.');
    }

    const evaluations = await this.evaluationRepository.findByInterviewId(interviewId);
    return { report, evaluations };
  }
}
export default ReportService;
