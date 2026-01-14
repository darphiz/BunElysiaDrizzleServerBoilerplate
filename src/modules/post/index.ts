import { Elysia } from 'elysia';
import { services } from '@/setup';
import { AppResponse } from '@/core/utils/response';
import { createPostSchema } from './post.schema';

const postModule = new Elysia({ prefix: '/posts' })
    .use(services)
    .get('/', async ({ postService }) =>
        AppResponse.success('Posts fetched', await postService.getPosts())
    )
    .get('/:id', async ({ params: { id }, postService }) => {
        const posts = await postService.getPostById(id);
        if (posts.length === 0) return AppResponse.error('Post not found');
        return AppResponse.success('Post fetched', posts[0]);
    })
    .post(
        '/',
        async ({ body, postService }) =>
            AppResponse.success('Post created', await postService.createPost(body)),
        {
            body: createPostSchema,
        }
    );

export default postModule;
