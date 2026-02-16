import { Elysia } from 'elysia';

const HEADER_NAME = 'x-request-id';

function generateId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Request ID middleware. Uses X-Request-ID from request or generates one.
 * Useful for tracing and log correlation.
 */
export const requestId = new Elysia({ name: 'request-id' })
    .derive({ as: 'global' }, ({ request }) => {
        const id = request.headers.get(HEADER_NAME) ?? generateId();
        return { requestId: id };
    })
    .onAfterResponse({ as: 'global' }, ({ requestId: id, set }) => {
        set.headers ??= {};
        (set.headers as Record<string, string>)[HEADER_NAME] = id;
    });
