import { describe, test, expect } from 'bun:test';
import { AppResponse } from '@/core/utils/response';

describe('AppResponse', () => {
    describe('success', () => {
        test('returns success response with default message', () => {
            const response = AppResponse.success();

            expect(response).toEqual({
                data: undefined,
                message: 'Request successful',
                errors: null,
            });
        });

        test('returns success response with custom message', () => {
            const response = AppResponse.success('Custom message');

            expect(response.message).toBe('Custom message');
        });

        test('returns success response with data', () => {
            const data = { id: '1', title: 'Test' };
            const response = AppResponse.success('Success', data);

            expect(response.data).toEqual(data);
            expect(response.message).toBe('Success');
        });

        test('returns success response with errors array', () => {
            const errors = [{ field: 'test', message: 'error' }];
            const response = AppResponse.success('Success', null, errors);

            expect(response.errors).toEqual(errors);
        });
    });

    describe('error', () => {
        test('returns error response with default message', () => {
            const response = AppResponse.error();

            expect(response).toEqual({
                message: 'Request failed',
                data: null,
                errors: null,
            });
        });

        test('returns error response with custom message', () => {
            const response = AppResponse.error('Something went wrong');

            expect(response.message).toBe('Something went wrong');
        });

        test('returns error response with data', () => {
            const data = { details: 'More info' };
            const response = AppResponse.error('Error', data);

            expect(response.data).toEqual(data);
        });

        test('returns error response with errors array', () => {
            const errors = [{ path: 'title', message: 'Required', code: '1' }];
            const response = AppResponse.error('Validation failed', null, errors);

            expect(response.errors).toEqual(errors);
        });
    });
});
