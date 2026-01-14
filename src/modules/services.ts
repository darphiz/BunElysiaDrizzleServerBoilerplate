import { db } from '@/core/db';
import { redis } from '@/core/redis';
import { logger } from '@/core/logger';
import PostService from './post/post.service';

// Centralized service instantiation
export const serviceContainer = {
    logger: logger,
    postService: new PostService(db, redis, logger),
    // Add more services here as you grow:
};

export type ServiceContainer = typeof serviceContainer;
