export default {
    app: {
        port: Number(Bun.env.PORT) || 8080,
    },
    database: {
        url: Bun.env.DATABASE_URL,
        poolSize: 20,
    },
    redis: {
        url: Bun.env.REDIS_URL,
    },
};
