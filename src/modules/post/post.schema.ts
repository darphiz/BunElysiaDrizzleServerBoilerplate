import { pgTable, uuid, text } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-typebox';
import { t } from 'elysia';
import { timeTrackers } from '@/db/common';

export const posts = pgTable('posts', {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    authorId: uuid('author_id'),
    ...timeTrackers,
});

export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;

const insertSchema = createInsertSchema(posts);
export const createPostSchema = t.Omit(insertSchema, ['id', 'createdAt', 'updatedAt']);
