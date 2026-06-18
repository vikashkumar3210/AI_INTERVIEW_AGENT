import request from 'supertest';
import mongoose from 'mongoose';
import fs from 'fs';
import { app } from '../app';
import { User } from '../database/models/user.model';
import { CandidateProfile } from '../database/models/candidate-profile.model';
import { RecruiterProfile } from '../database/models/recruiter-profile.model';
import { Resume } from '../database/models/resume.model';
import { Interview } from '../database/models/interview.model';
import { Question } from '../database/models/question.model';
import { getRedisClient, closeRedis } from '../config/redis';

describe('AI Interview Platform API Integration Tests', () => {
  let candidateToken: string;
  let recruiterToken: string;
  let candidateId: string;
  let recruiterId: string;
  let interviewId: string;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai_interview_platform');
    }
    const redis = getRedisClient();
    await redis.ping();
  });

  afterAll(async () => {
    await User.deleteMany({ email: { $in: ['candidate@test.com', 'recruiter@test.com'] } });
    await CandidateProfile.deleteMany({ userId: candidateId });
    await RecruiterProfile.deleteMany({ userId: recruiterId });
    if (interviewId) {
      await Interview.deleteOne({ _id: interviewId });
      await Question.deleteMany({ interviewId });
    }
    await mongoose.connection.close();
    await closeRedis();
  });

  describe('Auth Endpoints', () => {
    it('should register a candidate successfully', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'candidate@test.com',
          password: 'Password123!',
          role: 'candidate',
        });

      if (res.status !== 201) {
        console.error('Candidate registration failed:', res.status, res.body);
      }
      expect(res.status).toBe(201);
      expect(res.body.message).toContain('Registration successful');
    });

    it('should register a recruiter successfully', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'recruiter@test.com',
          password: 'Password123!',
          role: 'recruiter',
        });

      if (res.status !== 201) {
        console.error('Recruiter registration failed:', res.status, res.body);
      }
      expect(res.status).toBe(201);
      expect(res.body.message).toContain('Registration successful');
    });

    it('should verify email for candidate and recruiter', async () => {
      const candidateUser = await User.findOne({ email: 'candidate@test.com' });
      const recruiterUser = await User.findOne({ email: 'recruiter@test.com' });

      expect(candidateUser).toBeDefined();
      expect(recruiterUser).toBeDefined();

      candidateId = candidateUser!._id.toString();
      recruiterId = recruiterUser!._id.toString();

      const resCand = await request(app)
        .get(`/api/v1/auth/verify-email?token=${candidateUser!.verificationToken}`);
      expect(resCand.status).toBe(200);

      const resRec = await request(app)
        .get(`/api/v1/auth/verify-email?token=${recruiterUser!.verificationToken}`);
      expect(resRec.status).toBe(200);
    });

    it('should login candidate and return access and refresh tokens', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'candidate@test.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      candidateToken = res.body.accessToken;
    });

    it('should login recruiter and return access and refresh tokens', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'recruiter@test.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      recruiterToken = res.body.accessToken;
    });
  });

  describe('Candidate Profile Endpoints', () => {
    it('should fetch candidate profile', async () => {
      const res = await request(app)
        .get('/api/v1/candidates/profile')
        .set('Authorization', `Bearer ${candidateToken}`);

      expect(res.status).toBe(200);
      expect(res.body.userId).toBe(candidateId);
      expect(res.body.skills).toEqual([]);
    });

    it('should update candidate profile', async () => {
      const res = await request(app)
        .put('/api/v1/candidates/profile')
        .set('Authorization', `Bearer ${candidateToken}`)
        .send({
          skills: ['NodeJS', 'TypeScript', 'Jest'],
          education: [{ degree: 'B.S. Computer Science', school: 'MIT' }],
        });

      expect(res.status).toBe(200);
      expect(res.body.profile.skills).toContain('NodeJS');
      expect(res.body.profile.education[0].school).toBe('MIT');
    });
  });

  describe('Recruiter Profile Endpoints', () => {
    it('should fetch recruiter profile', async () => {
      const res = await request(app)
        .get('/api/v1/recruiters/profile')
        .set('Authorization', `Bearer ${recruiterToken}`);

      expect(res.status).toBe(200);
      expect(res.body.userId).toBe(recruiterId);
    });

    it('should update recruiter profile', async () => {
      const res = await request(app)
        .put('/api/v1/recruiters/profile')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({
          company: 'AI Solutions Inc',
          position: 'Lead Recruiter',
        });

      expect(res.status).toBe(200);
      expect(res.body.profile.company).toBe('AI Solutions Inc');
    });
  });

  describe('Interview Endpoints', () => {
    it('should schedule an interview by recruiter', async () => {
      const scheduledDate = new Date();
      scheduledDate.setDate(scheduledDate.getDate() + 2);

      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({
          candidateId,
          title: 'Backend Engineer Interview',
          roleType: 'technical',
          experienceLevel: 'mid',
          scheduledAt: scheduledDate,
          questions: [
            {
              text: 'Explain event loop in Node.js',
              expectedAnswer: 'It handles asynchronous callbacks in a single-threaded execution thread...',
              category: 'technical',
              difficulty: 'medium',
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.interview.title).toBe('Backend Engineer Interview');
      expect(res.body.questions.length).toBe(1);
      interviewId = res.body.interview._id;
    });

    it('should retrieve list of scheduled interviews for recruiter', async () => {
      const res = await request(app)
        .get('/api/v1/interviews')
        .set('Authorization', `Bearer ${recruiterToken}`);

      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it('should retrieve list of scheduled interviews for candidate', async () => {
      const res = await request(app)
        .get('/api/v1/interviews')
        .set('Authorization', `Bearer ${candidateToken}`);

      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it('should start interview by candidate', async () => {
      const res = await request(app)
        .post(`/api/v1/interviews/${interviewId}/start`)
        .set('Authorization', `Bearer ${candidateToken}`);

      expect(res.status).toBe(200);
      expect(res.body.session).toBeDefined();
      expect(res.body.session.status).toBe('active');
    });
  });

  describe('Resume Upload Endpoints', () => {
    it('should fail resume upload if file is missing', async () => {
      const res = await request(app)
        .post('/api/v1/resumes/upload')
        .set('Authorization', `Bearer ${candidateToken}`);

      expect(res.status).toBe(400);
    });

    it('should upload PDF resume successfully', async () => {
      const dummyPdfBuffer = Buffer.from('%PDF-1.4 ... mock pdf content ...');
      const res = await request(app)
        .post('/api/v1/resumes/upload')
        .set('Authorization', `Bearer ${candidateToken}`)
        .attach('resume', dummyPdfBuffer, { filename: 'resume.pdf', contentType: 'application/pdf' });

      expect(res.status).toBe(201);
      expect(res.body.resume.fileName).toBe('resume.pdf');
      
      const uploadedFile = res.body.resume.fileKey;
      if (uploadedFile && fs.existsSync(uploadedFile)) {
        fs.unlinkSync(uploadedFile);
      }
      await Resume.deleteOne({ _id: res.body.resume._id });
    });
  });
});
