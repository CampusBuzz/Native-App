import { Router } from 'express';
import {
  createJobListing,
  getJobListings,
  applyToJob,
  getApplicationsForJob,
  updateApplicationStatus,
} from '../controllers/project.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Apply auth middleware to protect resources
router.use(authMiddleware);

router.post('/', createJobListing);
router.get('/', getJobListings);
router.post('/:jobId/apply', applyToJob);
router.get('/:jobId/applications', getApplicationsForJob);
router.patch('/applications/:applicationId/status', updateApplicationStatus);

export default router;
