import React, { createContext, useContext, useState, useCallback } from 'react';
import { apiClient } from '../services/api.client';

export interface PollOption {
  id: string;
  text: string;
  voteCount: number;
  userVoted: boolean;
}

export interface Poll {
  id: string;
  question: string;
  expiresAt: string;
  options: PollOption[];
}

export interface Post {
  id: string;
  title: string;
  content: string;
  category: string;
  isAnonymous: boolean;
  authorId: string;
  upvoteCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  author: {
    email: string;
    profile: {
      fullName: string;
      avatarUrl: string | null;
    } | null;
  } | null;
  isUpvoted: boolean;
  poll?: Poll | null;
}

interface FeedContextType {
  professionalFeed: Post[];
  anonymousFeed: Post[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  fetchFeed: (feedType: 'professional' | 'anonymous', sortBy: 'NEW' | 'HOT', isRefresh?: boolean) => Promise<void>;
  upvotePost: (postId: string, feedType: 'professional' | 'anonymous') => Promise<void>;
  voteInPoll: (postId: string, optionId: string, feedType: 'professional' | 'anonymous') => Promise<void>;
}

const FeedContext = createContext<FeedContextType | undefined>(undefined);

export const FeedProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [professionalFeed, setProfessionalFeed] = useState<Post[]>([]);
  const [anonymousFeed, setAnonymousFeed] = useState<Post[]>([]);
  const [cursors, setCursors] = useState<{ professional: string | null; anonymous: string | null }>({
    professional: null,
    anonymous: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFeed = useCallback(async (
    feedType: 'professional' | 'anonymous',
    sortBy: 'NEW' | 'HOT',
    isRefresh: boolean = false
  ) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const currentCursor = isRefresh ? null : (feedType === 'professional' ? cursors.professional : cursors.anonymous);
      
      const response = await apiClient.get('/feed', {
        params: {
          feedType,
          sortBy,
          limit: 10,
          cursor: currentCursor || undefined,
        },
      });

      const { posts, nextCursor } = response.data as { posts: Post[]; nextCursor: string | null };

      if (feedType === 'professional') {
        setProfessionalFeed((prev) => (isRefresh ? posts : [...prev, ...posts]));
        setCursors((prev) => ({ ...prev, professional: nextCursor }));
      } else {
        setAnonymousFeed((prev) => (isRefresh ? posts : [...prev, ...posts]));
        setCursors((prev) => ({ ...prev, anonymous: nextCursor }));
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch campus feed');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [cursors]);

  const upvotePost = useCallback(async (postId: string, feedType: 'professional' | 'anonymous') => {
    const feed = feedType === 'professional' ? professionalFeed : anonymousFeed;
    const setFeed = feedType === 'professional' ? setProfessionalFeed : setAnonymousFeed;

    const originalPost = feed.find((p) => p.id === postId);
    if (!originalPost) return;

    const updatedPost = {
      ...originalPost,
      isUpvoted: !originalPost.isUpvoted,
      upvoteCount: originalPost.isUpvoted ? originalPost.upvoteCount - 1 : originalPost.upvoteCount + 1,
    };

    setFeed((prev) => prev.map((p) => (p.id === postId ? updatedPost : p)));

    try {
      await apiClient.post(`/feed/${postId}/upvote`);
    } catch (err) {
      setFeed((prev) => prev.map((p) => (p.id === postId ? originalPost : p)));
    }
  }, [professionalFeed, anonymousFeed]);

  const voteInPoll = useCallback(async (postId: string, optionId: string, feedType: 'professional' | 'anonymous') => {
    const feed = feedType === 'professional' ? professionalFeed : anonymousFeed;
    const setFeed = feedType === 'professional' ? setProfessionalFeed : setAnonymousFeed;

    const originalPost = feed.find((p) => p.id === postId);
    if (!originalPost || !originalPost.poll) return;

    const originalPoll = originalPost.poll;
    const updatedOptions = originalPoll.options.map((opt) => {
      if (opt.id === optionId) {
        return { ...opt, voteCount: opt.voteCount + 1, userVoted: true };
      }
      return opt;
    });

    const updatedPost = {
      ...originalPost,
      poll: { ...originalPoll, options: updatedOptions },
    };

    setFeed((prev) => prev.map((p) => (p.id === postId ? updatedPost : p)));

    try {
      const response = await apiClient.post('/feed/poll/vote', { optionId });
      const { options } = response.data as { options: PollOption[] };
      
      setFeed((prev) =>
        prev.map((p) =>
          p.id === postId && p.poll
            ? { ...p, poll: { ...p.poll, options } }
            : p
        )
      );
    } catch (err) {
      setFeed((prev) => prev.map((p) => (p.id === postId ? originalPost : p)));
    }
  }, [professionalFeed, anonymousFeed]);

  return (
    <FeedContext.Provider
      value={{
        professionalFeed,
        anonymousFeed,
        isLoading,
        isRefreshing,
        error,
        fetchFeed,
        upvotePost,
        voteInPoll,
      }}
    >
      {children}
    </FeedContext.Provider>
  );
};

export const useFeed = () => {
  const context = useContext(FeedContext);
  if (!context) {
    throw new Error('useFeed must be used within a FeedProvider');
  }
  return context;
};
