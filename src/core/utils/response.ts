export const AppResponse = {
    success: (message: string = 'Request successful', data?: unknown, errors?: Array<object>) => ({
        data,
        message,
        errors: errors || null,
    }),
    error: (message: string = 'Request failed', data?: unknown, errors?: Array<object>) => ({
        message,
        data: data || null,
        errors: errors || null,
    }),
};
