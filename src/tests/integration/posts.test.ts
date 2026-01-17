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
            expect(body.data).toEqual({
                records: [],
                meta: {
                    total: 0,
                    page: 1,
                    pageSize: 20,
                    totalPages: 0,
                    hasNext: false,
                    hasPrevious: false,
                },
            });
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
            expect(body.data.records).toHaveLength(2);
            expect(body.data.meta).toEqual({
                total: 2,
                page: 1,
                pageSize: 20,
                totalPages: 1,
                hasNext: false,
                hasPrevious: false,
            });
        });

        test('returns cached posts when available in Redis', async () => {
            const cachedResponse = {
                records: [{ id: 'cached', title: 'Cached Post' }],
                meta: {
                    total: 1,
                    page: 1,
                    pageSize: 20,
                    totalPages: 1,
                    hasNext: false,
                    hasPrevious: false,
                },
            };
            mocks.redis._cache['posts:p:1:s:20:o:desc'] = JSON.stringify(cachedResponse);

            const response = await app.handle(new Request('http://localhost/posts'));

            const body = await response.json();
            expect(body.data).toEqual(cachedResponse);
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
