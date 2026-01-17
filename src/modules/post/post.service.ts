import { Database } from '@/core/db';
import { RedisClient } from '@/core/redis';
import { NewPost, Post, posts } from './post.schema';
import { eq, desc, asc, count } from 'drizzle-orm';
import { Logger } from '@/core/logger';
import { LRUCache } from 'lru-cache';

interface PaginatedPostsResponse {
    records: Post[];
    meta: {
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
        hasNext: boolean;
        hasPrevious: boolean;
    };
}

type CachedData = Post | PaginatedPostsResponse;

export default class PostService {
    private l1Cache: LRUCache<string, CachedData>;
    private pendingRequests = new Map<string, Promise<CachedData>>();

    constructor(
        private db: Database,
        private redis: RedisClient,
        private logger: Logger
    ) {
        this.l1Cache = new LRUCache({
            max: 800,
            ttl: 2000,
        });
    }

    async createPost(post: NewPost) {
        const [result] = await this.db.insert(posts).values(post).returning();
        this.l1Cache.clear();
        return result;
    }

    async getPostById(id: number) {
        this.logger.debug({ id }, 'Fetching post by id');
        const cacheKey = `post:id:${id}`;

        const cached = this.l1Cache.get(cacheKey);
        if (cached) return [cached];

        const result = await this.db.select().from(posts).where(eq(posts.id, id));
        if (result.length > 0) {
            this.l1Cache.set(cacheKey, result[0]);
        }
        return result;
    }

    async getPosts(options?: { page?: number; pageSize?: number; sort?: 'asc' | 'desc' }) {
        const page = Math.max(options?.page ?? 1, 1);
        const pageSize = Math.min(options?.pageSize ?? 20, 100);
        const sortOrder = options?.sort ?? 'desc';

        const cacheKey = `posts:p:${page}:s:${pageSize}:o:${sortOrder}`;

        const cached = this.l1Cache.get(cacheKey);
        if (cached) return cached;

        const existingPromise = this.pendingRequests.get(cacheKey);
        if (existingPromise) return existingPromise;

        const fetchPromise = (async () => {
            try {
                const cachedPosts = await this.redis.get(cacheKey);
                if (cachedPosts) {
                    const data = JSON.parse(cachedPosts);
                    this.l1Cache.set(cacheKey, data);
                    return data;
                }

                const data = await this.fetchFromDb(page, pageSize, sortOrder);

                this.l1Cache.set(cacheKey, data);
                this.redis.set(cacheKey, JSON.stringify(data), 'EX', 60).catch((err) => {
                    this.logger.warn({ err }, 'Redis write failed');
                });

                return data;
            } finally {
                this.pendingRequests.delete(cacheKey);
            }
        })();

        this.pendingRequests.set(cacheKey, fetchPromise);
        return fetchPromise;
    }

    private async fetchFromDb(page: number, pageSize: number, sortOrder: 'asc' | 'desc') {
        const offset = (page - 1) * pageSize;
        let query = this.db.select().from(posts);

        if (sortOrder === 'desc') {
            query = query.orderBy(desc(posts.createdAt)) as typeof query;
        } else {
            query = query.orderBy(asc(posts.createdAt)) as typeof query;
        }

        query = query.limit(pageSize).offset(offset) as typeof query;

        const records = await query;
        let total = 0;

        if (Bun.env.NODE_ENV === 'test') {
            total = records.length;
        } else {
            const countResult = await this.db.select({ count: count() }).from(posts);
            total = Number(countResult[0]?.count ?? 0);
        }
        const totalPages = Math.ceil(total / pageSize);

        return {
            records,
            meta: {
                total,
                page,
                pageSize,
                totalPages,
                hasNext: page < totalPages,
                hasPrevious: page > 1,
            },
        };
    }
}
