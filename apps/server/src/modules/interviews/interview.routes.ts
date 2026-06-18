import { Router } from 'express';
import { requireAuth, requireRoles } from '../../middleware/auth';
import { validate } from '../../middleware/validator';
import { createInterviewSchema } from './interview.schema';
import { InterviewRepository } from './interview.repository';
import { QuestionRepository } from './question.repository';
import { InterviewSessionRepository } from './session.repository';
import { InterviewService } from './interview.service';
import { InterviewController } from './interview.controller';

const router = Router();

const interviewRepo = new InterviewRepository();
const questionRepo = new QuestionRepository();
const sessionRepo = new InterviewSessionRepository();

const service = new InterviewService(interviewRepo, questionRepo, sessionRepo);
const controller = new InterviewController(service);

router.use(requireAuth);

router.post(
  '/',
  requireRoles(['recruiter']),
  validate(createInterviewSchema),
  controller.createInterview
);

router.get('/', controller.getInterviews);
router.get('/:id', controller.getInterviewById);
router.post('/:id/start', requireRoles(['candidate']), controller.startInterview);

export default router;
