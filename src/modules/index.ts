import { Elysia } from 'elysia';
import postModule from './post';

export const modules = new Elysia().use(postModule);
