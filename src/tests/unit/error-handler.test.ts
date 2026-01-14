import { describe, test, expect } from 'bun:test';
import { Elysia, t } from 'elysia';
import { handleApplicationError } from '@/core/utils/error';

describe('Error Handler', () => {
    describe('Validation Errors', () => {
        const app = new Elysia()
            .onError((ctx) => handleApplicationError(ctx))
            .post('/test', ({ body }) => body, {
                body: t.Object({
                    title: t.String(),
                    email: t.String({ format: 'email' }),
                }),
            });

        test('returns 422 for validation errors', async () => {
            const response = await app.handle(
                new Request('http://localhost/test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: 123, email: 'invalid' }),
                })
            );

            expect(response.status).toBe(422);
        });

        test('returns proper error format for validation errors', async () => {
            const response = await app.handle(
                new Request('http://localhost/test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: 123, email: 'not-an-email' }),
                })
            );

            const body = await response.json();

            expect(body.message).toBe('Validation failed');
            expect(body.data).toBeNull();
            expect(Array.isArray(body.errors)).toBe(true);
            expect(body.errors.length).toBeGreaterThan(0);

            const error = body.errors[0];
            expect(error).toHaveProperty('message');
            expect(error).toHaveProperty('path');
            expect(error).toHaveProperty('code');
        });

        test('returns correct field path in validation errors', async () => {
            const response = await app.handle(
                new Request('http://localhost/test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: 'Valid', email: 'not-an-email' }),
                })
            );

            const body = await response.json();
            const emailError = body.errors.find((e: { path: string }) => e.path === 'email');

            expect(emailError).toBeDefined();
            expect(emailError.path).toBe('email');
        });
    });

    describe('Server Errors', () => {
        const app = new Elysia()
            .onError((ctx) => handleApplicationError(ctx))
            .get('/error', () => {
                throw new Error('Something went wrong');
            });

        test('returns 500 for server errors', async () => {
            const response = await app.handle(new Request('http://localhost/error'));

            expect(response.status).toBe(500);
        });

        test('returns error message in development', async () => {
            const originalEnv = process.env.NODE_ENV;
            process.env.NODE_ENV = 'development';

            const response = await app.handle(new Request('http://localhost/error'));
            const body = await response.json();

            expect(body.message).toBe('Something went wrong');

            process.env.NODE_ENV = originalEnv;
        });
    });

    describe('Not Found Errors', () => {
        const app = new Elysia()
            .onError((ctx) => handleApplicationError(ctx))
            .get('/exists', () => 'ok');

        test('returns 404 for non-existent routes', async () => {
            const response = await app.handle(new Request('http://localhost/does-not-exist'));

            expect(response.status).toBe(404);
        });

        test('returns proper error format for 404', async () => {
            const response = await app.handle(new Request('http://localhost/does-not-exist'));

            const body = await response.json();

            expect(body.message).toBe('Resource not found');
            expect(body.data).toBeNull();
            expect(body.errors).toBeNull();
        });
    });
});
