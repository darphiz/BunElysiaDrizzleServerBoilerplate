import Redis from 'ioredis';
import { logger } from './logger';
import config from 'config';

const redisConfig = config.get<{ url: string }>('redis');
const redis = new Redis(redisConfig.url, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    commandTimeout: 3000,
    retryStrategy(times) {
        const delay = Math.min(times * 200, 2000);
        return delay;
    },
});

redis.on('error', (err: Error & { code?: string }) => {
    if (err.code === 'ECONNREFUSED') {
        logger.warn(
            'Redis connection refused (ECONNREFUSED). Service will continue without Redis.'
        );
    } else {
        logger.error({ err, message: err.message }, 'Redis Error');
    }
});

redis.on('connect', () => {
    logger.info('Redis connected successfully');
});

export { redis };
export type RedisClient = typeof redis;
