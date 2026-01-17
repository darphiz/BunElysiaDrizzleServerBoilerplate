import { Elysia } from 'elysia';
import { services } from '@/setup';
import { AppResponse } from '@/core/utils/response';
import { createPostSchema, paginationQuerySchema } from './post.schema';

const postModule = new Elysia({ prefix: '/posts' })
    .use(services)
    .get(
        '/',
        async ({ query, postService }) =>
            AppResponse.success('Posts fetched', await postService.getPosts(query)),
        {
            query: paginationQuerySchema,
        }
    )
    .get('/:id', async ({ params: { id }, postService, set }) => {
        const posts = await postService.getPostById(Number(id));
        if (posts.length === 0) return AppResponse.notFound(set, 'Post not found');
        return AppResponse.success('Post fetched', posts[0]);
    })
    .post(
        '/',
        async ({ body, postService, set }) =>
            AppResponse.created(set, 'Post created', await postService.createPost(body)),
        {
            body: createPostSchema,
        }
    );

export default postModule;
