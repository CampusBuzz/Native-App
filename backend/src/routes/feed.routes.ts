import { Router } from 'express';
import { getFeed, upvotePost, votePoll } from '../controllers/feed.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Secure all feed routes
router.use(authMiddleware);

router.get('/', getFeed);
router.post('/:id/upvote', upvotePost);
router.post('/poll/vote', votePoll);

export default router;
