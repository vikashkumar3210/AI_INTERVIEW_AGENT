import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IEvaluation extends Document {
  interviewId: Types.ObjectId;
  questionId?: Types.ObjectId;
  score: number; // e.g. 1-10
  category: 'technical_skills' | 'communication' | 'confidence' | 'problem_solving' | 'behavioral_traits';
  feedback: string;
  createdAt: Date;
  updatedAt: Date;
}

const evaluationSchema = new Schema<IEvaluation>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
      index: true,
    },
    questionId: {
      type: Schema.Types.ObjectId,
      ref: 'Question',
    },
    score: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    category: {
      type: String,
      enum: ['technical_skills', 'communication', 'confidence', 'problem_solving', 'behavioral_traits'],
      required: true,
    },
    feedback: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Evaluation: Model<IEvaluation> = model<IEvaluation>('Evaluation', evaluationSchema);
