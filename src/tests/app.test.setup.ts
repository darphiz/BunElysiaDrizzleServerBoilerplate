import { Elysia } from 'elysia';
import { mock } from 'bun:test';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { AppResponse } from '@/core/utils/response';
import { handleApplicationError } from '@/core/utils/error';
import PostService from '@/modules/post/post.service';
import postModule from '@/modules/post';
import * as schema from '@/modules/post/post.schema';

// Mock data store
let mockPostsData: unknown[] = [];

// Use Drizzle's pg-proxy driver with mock callback
export const createMockDb = () => {
    return drizzle(
        async (_sql, _params, method) => {
            // Return mock data based on query type
            if (method === 'all') {
                if (_sql.toLowerCase().includes('count')) {
                    return { rows: [{ count: String(mockPostsData.length) }] };
                }
                return { rows: mockPostsData };
            }
            return { rows: [] };
        },
        { schema }
    );
};

// Helper to seed mock data
export const seedMockData = (data: unknown[]) => {
    mockPostsData = [...data];
};

// Helper to clear mock data
export const clearMockData = () => {
    mockPostsData = [];
};

// Mock Redis
export const createMockRedis = () => {
    const cache: Record<string, string> = {};

    return {
        get: mock(async (key: string) => cache[key] || null),
        set: mock(async (key: string, value: string) => {
            cache[key] = value;
            return 'OK';
        }),
        del: mock(async (key: string) => {
            delete cache[key];
            return 1;
        }),
        _cache: cache,
        _clear: () => {
            Object.keys(cache).forEach((key) => delete cache[key]);
        },
    };
};

// Mock logger (silent for tests)
export const createMockLogger = () => ({
    info: mock(() => {}),
    debug: mock(() => {}),
    warn: mock(() => {}),
    error: mock(() => {}),
});

// Create test app with mocked infrastructure
export const createTestApp = () => {
    const mockDb = createMockDb();
    const mockRedis = createMockRedis();
    const mockLogger = createMockLogger();

    // services
    const postService = new PostService(mockDb as never, mockRedis as never, mockLogger as never);

    const serviceDecorator = new Elysia({ name: 'test-services' })
        .decorate('logger', mockLogger)
        .decorate('postService', postService);

    const app = new Elysia()
        .onError((ctx) => handleApplicationError(ctx))
        .use(serviceDecorator)
        .use(postModule)
        .get('/', () => AppResponse.success('Server is running'));

    return {
        app,
        mocks: {
            db: mockDb,
            redis: mockRedis,
            logger: mockLogger,
            postService,
        },
    };
};

export { schema };
