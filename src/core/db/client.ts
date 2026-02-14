import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import postgres from 'postgres';
import { PGlite } from '@electric-sql/pglite';
import config from 'config';
import * as schema from './models';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

const isTest = Bun.env.NODE_ENV === 'test';

const dbInstance = (() => {
    if (isTest) {
        const client = new PGlite();
        return drizzlePglite(client, { schema });
    }

    const url = config.get<string>('database.url');
    const client = postgres(url, {
        max: config.get<number>('database.poolSize'),
    });
    return drizzlePostgres(client, { schema });
})();

export const db: Database = dbInstance as Database;
export type { Database };
