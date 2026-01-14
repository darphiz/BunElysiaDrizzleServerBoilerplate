import { describe, test, expect } from 'bun:test';
import { Elysia } from 'elysia';
import { AppResponse } from '@/core/utils/response';
import { handleApplicationError } from '@/core/utils/error';

describe('App Routes', () => {
    const app = new Elysia()
        .onError((ctx) => handleApplicationError(ctx))
        .get('/', () => AppResponse.success('Server is running'))
        .get('/health', () => ({ status: 'ok' }));

    describe('GET /', () => {
        test('returns success response', async () => {
            const response = await app.handle(new Request('http://localhost/'));

            expect(response.status).toBe(200);

            const body = await response.json();
            expect(body.message).toBe('Server is running');
        });
    });

    describe('GET /health', () => {
        test('returns health check response', async () => {
            const response = await app.handle(new Request('http://localhost/health'));

            expect(response.status).toBe(200);

            const body = await response.json();
            expect(body.status).toBe('ok');
        });
    });

    describe('404 Handling', () => {
        test('returns 404 for unknown routes', async () => {
            const response = await app.handle(new Request('http://localhost/unknown-route'));

            expect(response.status).toBe(404);

            const body = await response.json();
            expect(body.message).toBe('Resource not found');
        });
    });
});
