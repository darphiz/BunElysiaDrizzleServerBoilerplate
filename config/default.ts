export default {
    app: {
        port: 8080,
    },
    database: {
        url: Bun.env.DATABASE_URL,
    },
    redis: {
        url: Bun.env.REDIS_URL,
    },
};
