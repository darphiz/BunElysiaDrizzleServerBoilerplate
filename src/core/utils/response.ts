import { Context } from 'elysia';

export const HttpStatus = {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    INTERNAL_SERVER_ERROR: 500,
} as const;

type SetContext = Context['set'];

export const AppResponse = {
    success: (message: string = 'Request successful', data?: unknown) => ({
        data,
        message,
        errors: null,
    }),

    created: (set: SetContext, message: string = 'Resource created', data?: unknown) => {
        set.status = HttpStatus.CREATED;
        return {
            data,
            message,
            errors: null,
        };
    },

    error: (
        set: SetContext,
        message: string = 'Request failed',
        status: number = HttpStatus.BAD_REQUEST,
        errors?: Array<object>
    ) => {
        set.status = status;
        return {
            message,
            data: null,
            errors: errors || null,
        };
    },

    notFound: (set: SetContext, message: string = 'Resource not found') => {
        set.status = HttpStatus.NOT_FOUND;
        return {
            message,
            data: null,
            errors: null,
        };
    },

    unauthorized: (set: SetContext, message: string = 'Unauthorized') => {
        set.status = HttpStatus.UNAUTHORIZED;
        return {
            message,
            data: null,
            errors: null,
        };
    },

    forbidden: (set: SetContext, message: string = 'Forbidden') => {
        set.status = HttpStatus.FORBIDDEN;
        return {
            message,
            data: null,
            errors: null,
        };
    },

    badRequest: (set: SetContext, message: string = 'Bad request', errors?: Array<object>) => {
        set.status = HttpStatus.BAD_REQUEST;
        return {
            message,
            data: null,
            errors: errors || null,
        };
    },

    conflict: (set: SetContext, message: string = 'Conflict') => {
        set.status = HttpStatus.CONFLICT;
        return {
            message,
            data: null,
            errors: null,
        };
    },

    serverError: (set: SetContext, message: string = 'Internal server error') => {
        set.status = HttpStatus.INTERNAL_SERVER_ERROR;
        return {
            message,
            data: null,
            errors: null,
        };
    },
};
