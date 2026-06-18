import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IResume extends Document {
  candidateId: Types.ObjectId;
  fileKey: string;
  fileName: string;
  parsedContent?: Record<string, any>;
  rawText?: string;
  status: 'pending' | 'processing' | 'parsed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const resumeSchema = new Schema<IResume>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileKey: {
      type: String,
      required: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    parsedContent: {
      type: Schema.Types.Mixed,
    },
    rawText: {
      type: String,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'parsed', 'failed'],
      default: 'pending',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Resume: Model<IResume> = model<IResume>('Resume', resumeSchema);
