import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IRecruiterProfile extends Document {
  userId: Types.ObjectId;
  company: string;
  position: string;
  createdAt: Date;
  updatedAt: Date;
}

const recruiterProfileSchema = new Schema<IRecruiterProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
    },
    position: {
      type: String,
      required: [true, 'Recruiter job position/title is required'],
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const RecruiterProfile: Model<IRecruiterProfile> = model<IRecruiterProfile>('RecruiterProfile', recruiterProfileSchema);
