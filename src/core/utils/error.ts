import { ValidationError } from 'elysia';
import { logger } from '@/core/logger';
import { AppResponse } from '@/core/utils/response';

type ErrorContext = {
    code: string | number;
    error: Readonly<Error> | ValidationError | unknown;
    set: {
        status?: number | string;
        headers: Record<string, string | number | undefined>;
    };
};

export const handleApplicationError = ({ code, error, set: _set }: ErrorContext) => {
    const isError = error instanceof Error;
    const message = isError ? error.message : String(error);
    const stack = isError ? error.stack : undefined;

    const dummySet: any = {};

    if (code === 'NOT_FOUND') {
        return new Response(
            JSON.stringify(AppResponse.error(dummySet, 'Resource not found', 404)),
            {
                status: 404,
                headers: { 'content-type': 'application/json; charset=utf-8' },
            }
        );
    }

    if (code === 'VALIDATION' && error instanceof ValidationError) {
        const formattedErrors = error.all.map((err) => {
            // Remove leading slash and replace other slashes with dots for nested fields
            const path = err.path.startsWith('/')
                ? err.path.substring(1).replace(/\//g, '.')
                : err.path.replace(/\//g, '.');

            return {
                message: err.message,
                path: path || 'root',
                code: String(err.type),
            };
        });

        return new Response(
            JSON.stringify(AppResponse.error(dummySet, 'Validation failed', 422, formattedErrors)),
            {
                status: 422,
                headers: { 'content-type': 'application/json; charset=utf-8' },
            }
        );
    }

    logger.error(
        {
            code,
            message,
            stack,
            error: isError ? { message: error.message, stack: error.stack } : error,
        },
        'Server error'
    );

    return new Response(
        JSON.stringify(
            AppResponse.error(
                dummySet,
                Bun.env.NODE_ENV === 'production' ? 'Internal server error' : message,
                500
            )
        ),
        {
            status: 500,
            headers: { 'content-type': 'application/json; charset=utf-8' },
        }
    );
};
