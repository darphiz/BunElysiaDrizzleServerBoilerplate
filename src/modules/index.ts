import { Elysia } from 'elysia';
import postModule from './post';
import healthModule from './health';

export const modules = new Elysia().use(healthModule).use(postModule);
