import { describe, test, expect, beforeEach } from 'bun:test';
import { createTestApp, seedMockData, clearMockData } from '../app.test.setup';

describe('Posts Routes', () => {
    let app: ReturnType<typeof createTestApp>['app'];
    let mocks: ReturnType<typeof createTestApp>['mocks'];

    beforeEach(() => {
        const testApp = createTestApp();
        app = testApp.app;
        mocks = testApp.mocks;
        clearMockData();
        mocks.redis._clear();
    });

    describe('GET /posts', () => {
        test('returns empty list when no posts in database', async () => {
            seedMockData([]);

            const response = await app.handle(new Request('http://localhost/posts'));

            expect(response.status).toBe(200);

            const body = await response.json();
            expect(body.message).toBe('Posts fetched');
            expect(body.data).toEqual([]);
        });

        test('returns list of posts from database', async () => {
            const mockPosts = [
                { id: '1', title: 'First Post', content: 'Content 1' },
                { id: '2', title: 'Second Post', content: 'Content 2' },
            ];
            seedMockData(mockPosts);

            const response = await app.handle(new Request('http://localhost/posts'));

            expect(response.status).toBe(200);

            const body = await response.json();
            expect(body.message).toBe('Posts fetched');
            expect(body.data).toHaveLength(2);
        });

        test('returns cached posts when available in Redis', async () => {
            const cachedPosts = [{ id: 'cached', title: 'Cached Post' }];
            mocks.redis._cache['posts'] = JSON.stringify(cachedPosts);

            const response = await app.handle(new Request('http://localhost/posts'));

            const body = await response.json();
            expect(body.data).toEqual(cachedPosts);
        });
    });

    describe('GET /posts/:id', () => {
        test('returns single post when found', async () => {
            const mockPosts = [{ id: '123', title: 'Test Post', content: 'Test Content' }];
            seedMockData(mockPosts);

            const response = await app.handle(new Request('http://localhost/posts/123'));

            expect(response.status).toBe(200);

            const body = await response.json();
            expect(body.message).toBe('Post fetched');
        });

        test('returns error when post not found', async () => {
            seedMockData([]);

            const response = await app.handle(new Request('http://localhost/posts/non-existent'));

            const body = await response.json();
            expect(body.message).toBe('Post not found');
        });
    });
});
