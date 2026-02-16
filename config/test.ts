export default {
    app: {
        port: Number(Bun.env.PORT) || 0,
    },
    database: {
        url: Bun.env.DATABASE_URL ?? 'postgresql://user:password@localhost:5432/test_db',
        poolSize: 5,
    },
    redis: {
        url: Bun.env.REDIS_URL ?? 'redis://localhost:6379',
    },
};
