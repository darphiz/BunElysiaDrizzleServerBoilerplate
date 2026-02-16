import { Elysia } from 'elysia';
import { db } from '@/core/db';
import { redis } from '@/core/redis';
import { sql } from 'drizzle-orm';

const health = new Elysia({ prefix: '/health' })
    .get('/', async () => {
        const dbOk = await checkDb();
        const redisOk = await checkRedis();
        const status = dbOk && redisOk ? 'ok' : 'degraded';

        return {
            status,
            timestamp: new Date().toISOString(),
            services: {
                database: dbOk ? 'up' : 'down',
                redis: redisOk ? 'up' : 'down',
            },
        };
    })
    .get('/live', () => ({
        status: 'ok',
        message: 'Server is running',
    }))
    .get('/ready', async () => {
        const dbOk = await checkDb();
        const redisOk = await checkRedis();
        const ready = dbOk && redisOk;

        return {
            ready,
            database: dbOk,
            redis: redisOk,
        };
    });

async function checkDb(): Promise<boolean> {
    try {
        await db.execute(sql`SELECT 1`);
        return true;
    } catch {
        return false;
    }
}

async function checkRedis(): Promise<boolean> {
    try {
        await redis.ping();
        return true;
    } catch {
        return false;
    }
}

export default health;
