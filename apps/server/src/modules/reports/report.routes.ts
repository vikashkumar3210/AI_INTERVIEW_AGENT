import { Router } from 'express';
import { requireAuth, requireRoles } from '../../middleware/auth';
import { ReportRepository } from './report.repository';
import { EvaluationRepository } from './evaluation.repository';
import { InterviewRepository } from '../interviews/interview.repository';
import { ReportService } from './report.service';
import { ReportController } from './report.controller';

const router = Router();

const reportRepo = new ReportRepository();
const evaluationRepo = new EvaluationRepository();
const interviewRepo = new InterviewRepository();

const service = new ReportService(reportRepo, evaluationRepo, interviewRepo);
const controller = new ReportController(service, interviewRepo);

router.use(requireAuth);

router.get('/:interviewId', requireRoles(['candidate', 'recruiter']), controller.getReportByInterview);

export default router;
