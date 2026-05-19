import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

const prisma = new PrismaClient();

export const getFeed = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'User context is missing.' });
      return;
    }

    const { feedType, sortBy = 'NEW', limit = '10', cursor } = req.query as {
      feedType?: 'anonymous' | 'professional';
      sortBy?: 'NEW' | 'HOT';
      limit?: string;
      cursor?: string;
    };

    const take = parseInt(limit, 10);
    const parsedLimit = isNaN(take) ? 10 : take;
    const isAnonymousFilter = feedType === 'anonymous';

    if (sortBy === 'HOT') {
      const cursorPost = cursor
        ? await prisma.post.findUnique({ where: { id: cursor } })
        : null;

      const cursorScore = cursorPost
        ? (cursorPost.upvoteCount * 1.5) + (cursorPost.commentCount * 2.0) - 
          ((Date.now() - new Date(cursorPost.createdAt).getTime()) / 3600000) * 0.5
        : null;

      const queryParams: any[] = [isAnonymousFilter, parsedLimit + 1];
      
      let cursorCondition = '';
      if (cursorPost && cursorScore !== null) {
        cursorCondition = `
          AND (
            ((p."upvoteCount" * 1.5) + (p."commentCount" * 2.0) - (EXTRACT(EPOCH FROM (NOW() - p."createdAt")) / 3600) * 0.5) < $3
            OR (
              ((p."upvoteCount" * 1.5) + (p."commentCount" * 2.0) - (EXTRACT(EPOCH FROM (NOW() - p."createdAt")) / 3600) * 0.5) = $3
              AND p.id < $4
            )
          )
        `;
        queryParams.push(cursorScore, cursorPost.id);
      }

      const rawQuery = `
        SELECT 
          p.id, p.title, p.content, p.category, p."isAnonymous", p."authorId", 
          p."upvoteCount", p."commentCount", p."createdAt", p."updatedAt",
          u.email as "authorEmail",
          pr."fullName" as "authorName",
          pr."avatarUrl" as "authorAvatar",
          EXISTS(SELECT 1 FROM "Upvote" up WHERE up."postId" = p.id AND up."userId" = $1) as "isUpvoted",
          (p."upvoteCount" * 1.5 + p."commentCount" * 2.0 - (EXTRACT(EPOCH FROM (NOW() - p."createdAt")) / 3600) * 0.5) as "hotScore"
        FROM "Post" p
        JOIN "User" u ON p."authorId" = u.id
        LEFT JOIN "Profile" pr ON u.id = pr."userId"
        WHERE p."isAnonymous" = $2
        ${cursorCondition}
        ORDER BY "hotScore" DESC, p.id DESC
        LIMIT $${queryParams.length};
      `;

      const rawPosts = await prisma.$queryRawUnsafe<any[]>(
        rawQuery,
        userId,
        ...queryParams
      );

      let nextCursor: string | undefined = undefined;
      if (rawPosts.length > parsedLimit) {
        const nextItem = rawPosts.pop();
        nextCursor = nextItem.id;
      }

      const posts = rawPosts.map((post) => ({
        id: post.id,
        title: post.title,
        content: post.content,
        category: post.category,
        isAnonymous: post.isAnonymous,
        authorId: post.authorId,
        upvoteCount: post.upvoteCount,
        commentCount: post.commentCount,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
        author: post.isAnonymous ? null : {
          email: post.authorEmail,
          profile: {
            fullName: post.authorName,
            avatarUrl: post.authorAvatar,
          }
        },
        isUpvoted: post.isUpvoted,
      }));

      res.status(200).json({ posts, nextCursor });
      return;
    } else {
      const rawPosts = await prisma.post.findMany({
        where: { isAnonymous: isAnonymousFilter },
        take: parsedLimit + 1,
        cursor: cursor ? { id: cursor } : undefined,
        skip: cursor ? 1 : 0,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { include: { profile: true } },
          upvotes: { where: { userId } },
          poll: {
            include: {
              options: { include: { votes: true } },
            },
          },
        },
      });

      let nextCursor: string | undefined = undefined;
      if (rawPosts.length > parsedLimit) {
        const nextItem = rawPosts.pop();
        nextCursor = nextItem?.id;
      }

      const formattedPosts = rawPosts.map((post) => {
        const isUpvoted = post.upvotes.length > 0;
        return {
          id: post.id,
          title: post.title,
          content: post.content,
          category: post.category,
          isAnonymous: post.isAnonymous,
          authorId: post.authorId,
          upvoteCount: post.upvoteCount,
          commentCount: post.commentCount,
          createdAt: post.createdAt,
          updatedAt: post.updatedAt,
          author: post.isAnonymous ? null : {
            email: post.author.email,
            profile: post.author.profile ? {
              fullName: post.author.profile.fullName,
              avatarUrl: post.author.profile.avatarUrl,
            } : null,
          },
          isUpvoted,
          poll: post.poll ? {
            id: post.poll.id,
            question: post.poll.question,
            expiresAt: post.poll.expiresAt,
            options: post.poll.options.map((opt) => {
              const userVoted = opt.votes.some((v) => v.userId === userId);
              return {
                id: opt.id,
                text: opt.text,
                voteCount: opt.votes.length,
                userVoted,
              };
            }),
          } : null,
        };
      });

      res.status(200).json({ posts: formattedPosts, nextCursor });
      return;
    }
  } catch (error) {
    next(error);
  }
};

export const upvotePost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { id: postId } = req.params;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }

    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }

    const existingUpvote = await prisma.upvote.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    if (existingUpvote) {
      await prisma.$transaction([
        prisma.upvote.delete({ where: { userId_postId: { userId, postId } } }),
        prisma.post.update({
          where: { id: postId },
          data: { upvoteCount: { decrement: 1 } },
        }),
        prisma.user.update({
          where: { id: post.authorId },
          data: { reputationIndex: { decrement: 1 } },
        }),
      ]);
      res.status(200).json({ upvoted: false, message: 'Upvote removed.' });
      return;
    }

    await prisma.$transaction([
      prisma.upvote.create({ data: { userId, postId } }),
      prisma.post.update({
        where: { id: postId },
        data: { upvoteCount: { increment: 1 } },
      }),
      prisma.user.update({
        where: { id: post.authorId },
        data: { reputationIndex: { increment: 1 } },
      }),
    ]);
    res.status(200).json({ upvoted: true, message: 'Upvote registered.' });
  } catch (error) {
    next(error);
  }
};

export const votePoll = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { optionId } = req.body;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }

    if (!optionId) {
      res.status(400).json({ error: 'Option ID is required.' });
      return;
    }

    const option = await prisma.pollOption.findUnique({
      where: { id: optionId },
      include: { poll: true },
    });

    if (!option) {
      res.status(404).json({ error: 'Option not found.' });
      return;
    }

    if (new Date() > new Date(option.poll.expiresAt)) {
      res.status(400).json({ error: 'This poll has expired.' });
      return;
    }

    const existingVote = await prisma.vote.findFirst({
      where: {
        userId,
        option: { pollId: option.pollId },
      },
    });

    if (existingVote) {
      res.status(400).json({ error: 'You have already voted on this poll.' });
      return;
    }

    await prisma.vote.create({ data: { userId, optionId } });

    const updatedOptions = await prisma.pollOption.findMany({
      where: { pollId: option.pollId },
      include: { votes: true },
    });

    const optionsData = updatedOptions.map((opt) => ({
      id: opt.id,
      text: opt.text,
      voteCount: opt.votes.length,
      userVoted: opt.id === optionId,
    }));

    res.status(200).json({
      message: 'Vote recorded.',
      options: optionsData,
    });
  } catch (error) {
    next(error);
  }
};
