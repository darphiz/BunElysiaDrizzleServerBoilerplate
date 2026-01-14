import { drizzle } from 'drizzle-orm/bun-sql';
import { SQL } from 'bun';
import config from 'config';
import * as schema from '../db/schema';

const url = config.get<string>('database.url');
const client = new SQL(url, {
    prepare: false,
});
export const db = drizzle({ client, schema });
export type Database = typeof db;
