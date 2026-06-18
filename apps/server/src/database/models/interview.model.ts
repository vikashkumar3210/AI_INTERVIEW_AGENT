import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IInterview extends Document {
  candidateId: Types.ObjectId;
  recruiterId: Types.ObjectId;
  title: string;
  roleType: 'hr' | 'technical' | 'system_design' | 'coding';
  experienceLevel: 'junior' | 'mid' | 'senior' | 'lead';
  status: 'scheduled' | 'in_progress' | 'completed';
  scheduledAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const interviewSchema = new Schema<IInterview>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recruiterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    roleType: {
      type: String,
      enum: ['hr', 'technical', 'system_design', 'coding'],
      required: true,
    },
    experienceLevel: {
      type: String,
      enum: ['junior', 'mid', 'senior', 'lead'],
      required: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'completed'],
      default: 'scheduled',
      required: true,
    },
    scheduledAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Indexes for fast queries
interviewSchema.index({ recruiterId: 1, status: 1 });
interviewSchema.index({ candidateId: 1, status: 1 });
interviewSchema.index({ scheduledAt: 1 });

export const Interview: Model<IInterview> = model<IInterview>('Interview', interviewSchema);
