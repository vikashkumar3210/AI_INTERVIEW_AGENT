import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IQuestion extends Document {
  interviewId: Types.ObjectId;
  text: string;
  expectedAnswer: string;
  category: 'technical' | 'hr' | 'system_design' | 'behavioral';
  difficulty: 'easy' | 'medium' | 'hard';
  score?: number;
  feedback?: string;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestion>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
    },
    expectedAnswer: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['technical', 'hr', 'system_design', 'behavioral'],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: true,
    },
    score: {
      type: Number,
      default: null,
    },
    feedback: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Question: Model<IQuestion> = model<IQuestion>('Question', questionSchema);
