import { BaseRepository } from '../../database/base.repository';
import { Transcript, ITranscript } from '../../database/models/transcript.model';

export class TranscriptRepository extends BaseRepository<ITranscript> {
  constructor() {
    super(Transcript);
  }

  public async findBySessionIdSorted(sessionId: string): Promise<ITranscript[]> {
    return this.model.find({ sessionId }).sort({ timestamp: 1 }).exec();
  }
}
export default TranscriptRepository;
