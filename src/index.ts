import { Elysia } from 'elysia';
import { services } from '@/setup';
import { modules } from '@/modules';
import { logger } from '@/core/logger';
import config from 'config';
import { AppResponse } from '@/core/utils/response';
import { handleApplicationError } from '@/core/utils/error';
import { openapi } from '@elysiajs/openapi';
import { db } from '@/core/db';
import { sql } from 'drizzle-orm';
import { requestId } from '@/core/middleware/requestId';
import { cors } from '@/core/middleware/cors';
import { securityHeaders } from '@/core/middleware/security';

const PORT = config.get<number>('app.port');

async function checkDatabaseConnection(): Promise<boolean> {
    try {
        await db.execute(sql`SELECT 1`);
        logger.info('Database connection established');
        return true;
    } catch (error) {
        logger.error({ error }, 'Failed to connect to database');
        return false;
    }
}

async function bootstrap() {
    const dbHealthy = await checkDatabaseConnection();
    if (!dbHealthy) {
        logger.error('Exiting due to database connection failure');
        process.exit(1);
    }

    const app = new Elysia()
        .use(requestId)
        .use(cors)
        .use(securityHeaders)
        .use(
            openapi({
                documentation: {
                    info: {
                        title: 'Elysia Boilerplate API',
                        version: '1.0.0',
                        description: 'Production-ready Elysia API boilerplate',
                    },
                },
                provider: 'scalar',
                path: '/docs',
            })
        )
        .onBeforeHandle(({ request, requestId: reqId }) => {
            logger.info(
                {
                    requestId: reqId,
                    method: request.method,
                    url: new URL(request.url).pathname,
                },
                'Incoming request'
            );
        })
        .onAfterResponse(({ request, set, requestId: reqId }) => {
            logger.info(
                {
                    requestId: reqId,
                    method: request.method,
                    url: new URL(request.url).pathname,
                    status: set.status,
                },
                'Response sent'
            );
        })
        .onError((ctx) => handleApplicationError(ctx))
        .use(services)
        .use(modules)
        .get('/', () => AppResponse.success('Server is running'))
        .listen(PORT);

    logger.info(`Server is running at http://${app.server?.hostname}:${app.server?.port}`);
}

bootstrap();
