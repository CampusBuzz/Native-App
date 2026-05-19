import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

const prisma = new PrismaClient();

const triggerNotification = async (userId: string, title: string, body: string) => {
  console.log(`[Notification Engine]: Dispatching alert to ${userId} - "${title}: ${body}"`);
};

export const createJobListing = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { title, content, roleTitle, compensation, requirements } = req.body;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }

    if (!title || !content || !roleTitle || !compensation || !requirements) {
      res.status(400).json({ error: 'All fields (title, content, roleTitle, compensation, requirements) are required.' });
      return;
    }

    const post = await prisma.post.create({
      data: {
        title,
        content,
        category: 'JOB_ALERT',
        isAnonymous: false,
        authorId: userId,
        jobListing: {
          create: {
            recruiterId: userId,
            roleTitle,
            compensation,
            requirements,
          },
        },
      },
      include: {
        jobListing: true,
      },
    });

    res.status(201).json({ message: 'Job listing posted.', post });
  } catch (error) {
    next(error);
  }
};

export const getJobListings = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search, limit = '20', offset = '0' } = req.query as {
      search?: string;
      limit?: string;
      offset?: string;
    };

    const take = parseInt(limit, 10);
    const skip = parseInt(offset, 10);
    const parsedLimit = isNaN(take) ? 20 : take;
    const parsedSkip = isNaN(skip) ? 0 : skip;

    const where: any = {
      category: 'JOB_ALERT',
      jobListing: { isNot: null },
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
        { jobListing: { roleTitle: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const posts = await prisma.post.findMany({
      where,
      take: parsedLimit,
      skip: parsedSkip,
      orderBy: { createdAt: 'desc' },
      include: {
        author: { include: { profile: true } },
        jobListing: {
          include: {
            applications: { select: { id: true, applicantId: true } },
          },
        },
      },
    });

    const formattedListings = posts.map((post) => ({
      id: post.id,
      title: post.title,
      content: post.content,
      createdAt: post.createdAt,
      author: {
        fullName: post.author.profile?.fullName || 'Campus Partner',
        avatarUrl: post.author.profile?.avatarUrl,
      },
      jobListing: {
        id: post.jobListing!.id,
        roleTitle: post.jobListing!.roleTitle,
        compensation: post.jobListing!.compensation,
        requirements: post.jobListing!.requirements,
        applicantCount: post.jobListing!.applications.length,
      },
    }));

    res.status(200).json({ listings: formattedListings });
  } catch (error) {
    next(error);
  }
};

export const applyToJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const applicantId = req.user?.id;
    const { jobId } = req.params;
    const { resumeUrl, coverLetter } = req.body;

    if (!applicantId) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }

    const job = await prisma.jobListing.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      res.status(404).json({ error: 'Job listing not found.' });
      return;
    }

    if (job.recruiterId === applicantId) {
      res.status(400).json({ error: 'You cannot apply to your own job listing.' });
      return;
    }

    const existingApplication = await prisma.application.findUnique({
      where: { jobId_applicantId: { jobId, applicantId } },
    });

    if (existingApplication) {
      res.status(400).json({ error: 'You have already applied for this role.' });
      return;
    }

    const application = await prisma.application.create({
      data: {
        jobId,
        applicantId,
        resumeUrl,
        coverLetter,
      },
    });

    await triggerNotification(
      job.recruiterId,
      'New Job Application Received!',
      `A candidate has applied for ${job.roleTitle}.`
    );

    res.status(201).json({ message: 'Application registered.', application });
  } catch (error) {
    next(error);
  }
};

export const getApplicationsForJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { jobId } = req.params;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }

    const job = await prisma.jobListing.findUnique({ where: { id: jobId } });
    if (!job) {
      res.status(404).json({ error: 'Job listing not found.' });
      return;
    }

    if (job.recruiterId !== userId) {
      res.status(403).json({ error: 'Access denied. You do not own this listing.' });
      return;
    }

    const applications = await prisma.application.findMany({
      where: { jobId },
      include: {
        applicant: { include: { profile: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formattedApplications = applications.map((app) => ({
      id: app.id,
      status: app.status,
      resumeUrl: app.resumeUrl,
      coverLetter: app.coverLetter,
      createdAt: app.createdAt,
      applicant: {
        id: app.applicantId,
        email: app.applicant.email,
        fullName: app.applicant.profile?.fullName || 'Anonymous Student',
        avatarUrl: app.applicant.profile?.avatarUrl,
        portfolioUrl: app.applicant.profile?.portfolioUrl,
        academicProgram: app.applicant.profile?.academicProgram,
        specializations: app.applicant.profile?.specializations || [],
      },
    }));

    res.status(200).json({ applications: formattedApplications });
  } catch (error) {
    next(error);
  }
};

export const updateApplicationStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { applicationId } = req.params;
    const { status } = req.body;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }

    if (!status || !['REVIEWING', 'ACCEPTED', 'REJECTED'].includes(status)) {
      res.status(400).json({ error: 'Valid status required.' });
      return;
    }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: true,
      },
    });

    if (!application) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    if (application.job.recruiterId !== userId) {
      res.status(403).json({ error: 'Unauthorized transaction.' });
      return;
    }

    const updatedApplication = await prisma.application.update({
      where: { id: applicationId },
      data: { status },
    });

    await triggerNotification(
      application.applicantId,
      'Application Status Updated',
      `Your application for ${application.job.roleTitle} is now: ${status}.`
    );

    res.status(200).json({ message: 'Status updated.', application: updatedApplication });
  } catch (error) {
    next(error);
  }
};
