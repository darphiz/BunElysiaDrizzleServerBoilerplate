import { Elysia } from 'elysia';

/**
 * Security headers middleware. Reduces exposure to common web vulnerabilities.
 */
export const securityHeaders = new Elysia({ name: 'security-headers' }).onAfterResponse(
    { as: 'global' },
    ({ set }) => {
        set.headers ??= {};
        Object.assign(set.headers, {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'X-XSS-Protection': '1; mode=block',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
        });
    }
);
