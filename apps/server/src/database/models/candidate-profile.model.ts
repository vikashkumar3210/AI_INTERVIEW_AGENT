import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IExperience {
  title: string;
  company: string;
  startDate?: Date;
  endDate?: Date;
  current: boolean;
  description?: string;
}

export interface IEducation {
  degree: string;
  school: string;
  fieldOfStudy?: string;
  startYear?: number;
  endYear?: number;
}

export interface IProject {
  name: string;
  description?: string;
  technologies: string[];
  url?: string;
}

export interface ICandidateProfile extends Document {
  userId: Types.ObjectId;
  skills: string[];
  experience: IExperience[];
  education: IEducation[];
  projects: IProject[];
  certifications: string[];
  createdAt: Date;
  updatedAt: Date;
}

const experienceSchema = new Schema<IExperience>({
  title: { type: String, required: true },
  company: { type: String, required: true },
  startDate: { type: Date },
  endDate: { type: Date },
  current: { type: Boolean, default: false },
  description: { type: String },
});

const educationSchema = new Schema<IEducation>({
  degree: { type: String, required: true },
  school: { type: String, required: true },
  fieldOfStudy: { type: String },
  startYear: { type: Number },
  endYear: { type: Number },
});

const projectSchema = new Schema<IProject>({
  name: { type: String, required: true },
  description: { type: String },
  technologies: [{ type: String }],
  url: { type: String },
});

const candidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    skills: {
      type: [String],
      default: [],
      index: true, // Multikey index
    },
    experience: {
      type: [experienceSchema],
      default: [],
    },
    education: {
      type: [educationSchema],
      default: [],
    },
    projects: {
      type: [projectSchema],
      default: [],
    },
    certifications: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const CandidateProfile: Model<ICandidateProfile> = model<ICandidateProfile>('CandidateProfile', candidateProfileSchema);
