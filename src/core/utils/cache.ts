import { LRUCache } from 'lru-cache';
import { logger } from '../logger';

const isTest = Bun.env.NODE_ENV === 'test';
const memoryCache = new LRUCache<string, string>({ max: 1000 });

const getRedis = async () => {
    const { redis } = await import('../redis');
    return redis;
};

export const setCache = async <T>(key: string, value: T, ttlSeconds?: number): Promise<void> => {
    try {
        const stringValue = JSON.stringify(value);
        if (isTest) {
            memoryCache.set(key, stringValue, { ttl: ttlSeconds ? ttlSeconds * 1000 : undefined });
            return;
        }

        const redis = await getRedis();
        if (ttlSeconds) {
            await redis.set(key, stringValue, 'EX', ttlSeconds);
        } else {
            await redis.set(key, stringValue);
        }
    } catch (error) {
        logger.error(error, `failed to set cache for key: ${key}`);
    }
};

export const getCache = async <T>(key: string): Promise<T | null> => {
    try {
        if (isTest) {
            const value = memoryCache.get(key);
            if (!value) return null;
            return JSON.parse(value) as T;
        }

        const redis = await getRedis();
        const value = await redis.get(key);
        if (!value) return null;
        return JSON.parse(value) as T;
    } catch (error) {
        logger.error(error, `failed to get cache for key: ${key}`);
        return null;
    }
};

export const deleteCache = async (key: string): Promise<void> => {
    try {
        if (isTest) {
            memoryCache.delete(key);
            return;
        }

        const redis = await getRedis();
        await redis.del(key);
    } catch (error) {
        logger.error(error, `failed to delete cache for key: ${key}`);
    }
};
