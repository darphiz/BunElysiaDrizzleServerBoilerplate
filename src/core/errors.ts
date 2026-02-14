export class CaughtError<T = Record<string, unknown>> extends Error {
    statusCode: number;
    status: number;
    field?: keyof T & string;

    constructor(message: string, opts?: { statusCode?: number; field?: keyof T & string }) {
        super(message);
        this.name = 'CaughtError';
        this.statusCode = opts?.statusCode ?? 400;
        this.status = this.statusCode;
        this.field = opts?.field;
    }
}
