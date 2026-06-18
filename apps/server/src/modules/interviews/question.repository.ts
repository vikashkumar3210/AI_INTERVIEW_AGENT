import { BaseRepository } from '../../database/base.repository';
import { Question, IQuestion } from '../../database/models/question.model';

export class QuestionRepository extends BaseRepository<IQuestion> {
  constructor() {
    super(Question);
  }

  public async findByInterviewId(interviewId: string): Promise<IQuestion[]> {
    return this.model.find({ interviewId }).exec();
  }
}
export default QuestionRepository;
