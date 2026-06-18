import { Router } from 'express';
import { requireAuth, requireRoles } from '../../middleware/auth';
import { validate } from '../../middleware/validator';
import { updateRecruiterProfileSchema } from './recruiter.schema';
import { RecruiterRepository } from './recruiter.repository';
import { RecruiterService } from './recruiter.service';
import { RecruiterController } from './recruiter.controller';

const router = Router();
const recruiterRepository = new RecruiterRepository();
const recruiterService = new RecruiterService(recruiterRepository);
const recruiterController = new RecruiterController(recruiterService);

router.use(requireAuth);
router.use(requireRoles(['recruiter']));

router.get('/profile', recruiterController.getProfile);
router.put('/profile', validate(updateRecruiterProfileSchema), recruiterController.updateProfile);
router.get('/candidates', recruiterController.getCandidates);

export default router;
