import { Elysia } from 'elysia';

const defaultOrigin = '*';
const defaultMethods = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
const defaultHeaders = 'Content-Type, Authorization, X-Request-ID';

/**
 * CORS middleware. In production, set CORS_ORIGIN to restrict origins.
 */
export const cors = new Elysia({ name: 'cors' })
    .onBeforeHandle({ as: 'global' }, ({ request, set }) => {
        set.headers ??= {};
        const origin = Bun.env.CORS_ORIGIN ?? defaultOrigin;
        set.headers['Access-Control-Allow-Origin'] = origin;
        set.headers['Access-Control-Allow-Methods'] = Bun.env.CORS_METHODS ?? defaultMethods;
        set.headers['Access-Control-Allow-Headers'] = Bun.env.CORS_HEADERS ?? defaultHeaders;
        set.headers['Access-Control-Max-Age'] = '86400';

        if (request.method === 'OPTIONS') {
            set.status = 204;
            const headers = new Headers(set.headers as Record<string, string>);
            return new Response(null, { status: 204, headers });
        }
    })
    .onAfterResponse({ as: 'global' }, ({ set }) => {
        const origin = Bun.env.CORS_ORIGIN ?? defaultOrigin;
        set.headers ??= {};
        set.headers['Access-Control-Allow-Origin'] = origin;
        set.headers['Access-Control-Allow-Methods'] = Bun.env.CORS_METHODS ?? defaultMethods;
        set.headers['Access-Control-Allow-Headers'] = Bun.env.CORS_HEADERS ?? defaultHeaders;
    });
