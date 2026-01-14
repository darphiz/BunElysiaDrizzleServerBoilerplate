import { defineConfig } from 'drizzle-kit';

export default defineConfig({
    schema: './src/db/schema.ts',
    out: './src/db/migrations',
    dialect: 'postgresql',
    dbCredentials: {
        // Use direct Postgres connection for migrations (not PgBouncer)
        url: Bun.env.MIGRATION_DATABASE_URL || Bun.env.DATABASE_URL!,
    },
});
