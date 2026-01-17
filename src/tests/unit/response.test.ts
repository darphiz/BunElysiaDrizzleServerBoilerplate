import { describe, test, expect } from 'bun:test';
import { AppResponse, HttpStatus } from '@/core/utils/response';

const mockSet: any = {
    status: 200,
};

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
    });

    describe('error', () => {
        test('returns error response with default message', () => {
            const response = AppResponse.error(mockSet);

            expect(response).toEqual({
                message: 'Request failed',
                data: null,
                errors: null,
            });
            expect(mockSet.status).toBe(HttpStatus.BAD_REQUEST);
        });

        test('returns error response with custom message', () => {
            const response = AppResponse.error(mockSet, 'Something went wrong');

            expect(response.message).toBe('Something went wrong');
            expect(mockSet.status).toBe(HttpStatus.BAD_REQUEST);
        });

        test('returns error response with errors array', () => {
            const errors = [{ path: 'title', message: 'Required', code: '1' }];
            const response = AppResponse.error(
                mockSet,
                'Validation failed',
                HttpStatus.BAD_REQUEST,
                errors
            );

            expect(response.errors).toEqual(errors);
            expect(mockSet.status).toBe(HttpStatus.BAD_REQUEST);
        });
    });
});
