import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IReport extends Document {
  interviewId: Types.ObjectId;
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  hiringRecommendation: 'strong_hire' | 'hire' | 'no_hire' | 'strong_no_hire';
  detailedFeedback: string;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
      unique: true,
      index: true,
    },
    overallScore: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    strengths: {
      type: [String],
      required: true,
      default: [],
    },
    weaknesses: {
      type: [String],
      required: true,
      default: [],
    },
    hiringRecommendation: {
      type: String,
      enum: ['strong_hire', 'hire', 'no_hire', 'strong_no_hire'],
      required: true,
    },
    detailedFeedback: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Report: Model<IReport> = model<IReport>('Report', reportSchema);
