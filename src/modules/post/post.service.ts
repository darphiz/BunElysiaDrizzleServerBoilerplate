import { Database } from '@/core/db';
import { RedisClient } from '@/core/redis';
import { NewPost, posts } from './post.schema';
import { eq } from 'drizzle-orm';
import { Logger } from '@/core/logger';

export default class PostService {
    constructor(
        private db: Database,
        private redis: RedisClient,
        private logger: Logger
    ) {}

    async createPost(post: NewPost) {
        const result = await this.db.insert(posts).values(post);
        return result;
    }

    async getPostById(id: string) {
        this.logger.debug({ id }, 'Fetching post by id');
        const result = await this.db.select().from(posts).where(eq(posts.id, id));
        return result;
    }

    async getPosts() {
        try {
            const cachedPosts = await this.redis.get('posts');
            if (cachedPosts) {
                return JSON.parse(cachedPosts);
            }
        } catch (err: unknown) {
            const error = err as Error & { code?: string };
            this.logger.warn(
                {
                    err_message: error.message,
                    err_code: error.code,
                },
                'Redis read failed or timed out, falling back to DB'
            );
        }

        const result = await this.db.select().from(posts);

        try {
            await this.redis.set('posts', JSON.stringify(result), 'EX', 60);
        } catch (err: unknown) {
            const error = err as Error & { code?: string };
            this.logger.warn(
                {
                    err_message: error.message,
                    err_code: error.code,
                },
                'Redis write failed'
            );
        }

        return result;
    }
}
