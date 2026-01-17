import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import config from 'config';
import * as schema from '../db/schema';

const url = config.get<string>('database.url');
const client = postgres(url, {
    max: config.get<number>('database.poolSize'),
});
export const db = drizzle(client, { schema });
export type Database = typeof db;
