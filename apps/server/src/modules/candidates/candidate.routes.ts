import { Router } from 'express';
import { requireAuth, requireRoles } from '../../middleware/auth';
import { validate } from '../../middleware/validator';
import { updateCandidateProfileSchema } from './candidate.schema';
import { CandidateRepository } from './candidate.repository';
import { CandidateService } from './candidate.service';
import { CandidateController } from './candidate.controller';

const router = Router();
const candidateRepository = new CandidateRepository();
const candidateService = new CandidateService(candidateRepository);
const candidateController = new CandidateController(candidateService);

router.use(requireAuth);
router.use(requireRoles(['candidate']));

router.get('/profile', candidateController.getProfile);
router.put('/profile', validate(updateCandidateProfileSchema), candidateController.updateProfile);

export default router;
