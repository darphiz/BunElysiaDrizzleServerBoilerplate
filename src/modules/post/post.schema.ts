import { pgTable, integer, text } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-typebox';
import { t } from 'elysia';
import { timeTrackers } from '@/db/common';

export const posts = pgTable('posts', {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    authorName: text('author_name'),
    ...timeTrackers,
});

export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;

const insertSchema = createInsertSchema(posts);
export const createPostSchema = t.Omit(insertSchema, ['id', 'createdAt', 'updatedAt']);

export const paginationQuerySchema = t.Object({
    page: t.Optional(
        t.Number({
            minimum: 1,
            default: 1,
            description: 'Page number',
        })
    ),
    pageSize: t.Optional(
        t.Number({
            minimum: 1,
            maximum: 100,
            default: 20,
            description: 'Number of items per page',
        })
    ),
    sort: t.Optional(
        t.Union([t.Literal('asc'), t.Literal('desc')], {
            default: 'desc',
            description: 'Sort order by creation date',
        })
    ),
});
