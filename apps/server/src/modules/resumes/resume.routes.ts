import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRoles } from '../../middleware/auth';
import { ResumeRepository } from './resume.repository';
import { ResumeService } from './resume.service';
import { ResumeController } from './resume.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

const router = Router();
const resumeRepository = new ResumeRepository();
const resumeService = new ResumeService(resumeRepository);
const resumeController = new ResumeController(resumeService);

router.use(requireAuth);

router.post(
  '/upload',
  requireRoles(['candidate']),
  upload.single('resume'),
  resumeController.uploadResume
);

router.get('/', requireRoles(['candidate']), resumeController.getResumes);
router.get('/:id', requireRoles(['candidate', 'recruiter']), resumeController.getResumeById);

export default router;
