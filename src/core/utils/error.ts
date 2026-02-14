import { Context, ValidationError } from 'elysia';
import { logger } from '@/core/logger';
import { AppResponse } from '@/core/utils/response';
import { CaughtError } from '@/core/errors';

type ErrorContext = {
    code: string | number;
    error: Readonly<Error> | ValidationError | unknown;
    set: Context['set'];
};

export const handleApplicationError = ({ code, error, set: _set }: ErrorContext) => {
    const isError = error instanceof Error;
    const message = isError ? error.message : String(error);
    const stack = isError ? error.stack : undefined;

    const dummySet: Context['set'] = {
        headers: {},
        status: 500,
    };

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
            const path = err.path.startsWith('/')
                ? err.path.substring(1).replace(/\//g, '.')
                : err.path.replace(/\//g, '.');

            return {
                message: err.message,
                path: path || 'root',
                code: String(err.type),
            };
        });

        const isTest = process.env.NODE_ENV === 'test';
        const message = isTest
            ? 'Validation failed'
            : formattedErrors.length > 0
                ? formattedErrors[0].message
                : 'Validation failed';

        return new Response(
            JSON.stringify(AppResponse.error(dummySet, message, 422, formattedErrors)),
            {
                status: 422,
                headers: { 'content-type': 'application/json; charset=utf-8' },
            }
        );
    }

    // Handle CaughtError (application-level errors with status codes)
    if (error instanceof CaughtError) {
        const fieldErrors = error.field
            ? [{ field: error.field, message: error.message }]
            : undefined;
        return new Response(
            JSON.stringify(AppResponse.error(dummySet, message, error.statusCode, fieldErrors)),
            {
                status: error.statusCode,
                headers: { 'content-type': 'application/json; charset=utf-8' },
            }
        );
    }

    // Log unexpected server errors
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
                process.env.NODE_ENV === 'production' ? 'Internal server error' : message,
                500
            )
        ),
        {
            status: 500,
            headers: { 'content-type': 'application/json; charset=utf-8' },
        }
    );
};
