import { BaseRepository } from '../../database/base.repository';
import { Evaluation, IEvaluation } from '../../database/models/evaluation.model';

export class EvaluationRepository extends BaseRepository<IEvaluation> {
  constructor() {
    super(Evaluation);
  }

  public async findByInterviewId(interviewId: string): Promise<IEvaluation[]> {
    return this.model.find({ interviewId }).exec();
  }
}
export default EvaluationRepository;
