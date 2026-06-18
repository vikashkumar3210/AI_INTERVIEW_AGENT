import { Schema, model, Document, Model, Types } from 'mongoose';

export interface ITranscript extends Document {
  sessionId: Types.ObjectId;
  speaker: 'candidate' | 'interviewer';
  text: string;
  audioKey?: string;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transcriptSchema = new Schema<ITranscript>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'InterviewSession',
      required: true,
    },
    speaker: {
      type: String,
      enum: ['candidate', 'interviewer'],
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    audioKey: {
      type: String,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Chronological compound index
transcriptSchema.index({ sessionId: 1, timestamp: 1 });

export const Transcript: Model<ITranscript> = model<ITranscript>('Transcript', transcriptSchema);
