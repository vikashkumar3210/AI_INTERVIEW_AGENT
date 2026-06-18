import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IInterviewSession extends Document {
  interviewId: Types.ObjectId;
  socketId?: string;
  rtcSessionId?: string;
  status: 'active' | 'disconnected' | 'finished';
  startedAt: Date;
  endedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const interviewSessionSchema = new Schema<IInterviewSession>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
      index: true,
    },
    socketId: {
      type: String,
      index: true,
    },
    rtcSessionId: {
      type: String,
    },
    status: {
      type: String,
      enum: ['active', 'disconnected', 'finished'],
      default: 'active',
      required: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    endedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const InterviewSession: Model<IInterviewSession> = model<IInterviewSession>('InterviewSession', interviewSessionSchema);
