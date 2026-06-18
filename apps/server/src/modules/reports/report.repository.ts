import { BaseRepository } from '../../database/base.repository';
import { Report, IReport } from '../../database/models/report.model';

export class ReportRepository extends BaseRepository<IReport> {
  constructor() {
    super(Report);
  }

  public async findByInterviewId(interviewId: string): Promise<IReport | null> {
    return this.model.findOne({ interviewId }).exec();
  }
}
export default ReportRepository;
