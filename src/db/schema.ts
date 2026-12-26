import {
  boolean,
  foreignKey,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { ViewPreferences } from '../types.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workspaces = pgTable('workspaces', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  startDate: text('start_date').notNull(),
  northStar: text('north_star').notNull(),
  weeklyFocus: text('weekly_focus').notNull(),
  nextReview: text('next_review').notNull(),
  viewJson: jsonb('view_json').$type<ViewPreferences>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tasks = pgTable(
  'tasks',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    id: text('id').notNull(),
    p: integer('p').notNull(),
    title: text('title').notNull(),
    note: text('note').notNull().default(''),
    category: text('category').notNull(),
    dueDate: text('due_date').notNull().default(''),
    impact: integer('impact').notNull().default(3),
    urgency: integer('urgency').notNull().default(3),
    status: text('status').notNull().default('todo'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.id] })],
);

export const workLogs = pgTable(
  'work_logs',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    id: text('id').notNull(),
    date: text('date').notNull(),
    type: text('type').notNull(),
    title: text('title').notNull(),
    detail: text('detail').notNull().default(''),
    impactNote: text('impact_note').notNull().default(''),
    hours: real('hours').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.id] })],
);

export const goals = pgTable(
  'goals',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    id: text('id').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    targetDate: text('target_date').notNull().default(''),
    color: text('color').notNull().default('#2CE08D'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.id] })],
);

export const goalMilestones = pgTable(
  'goal_milestones',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    id: text('id').notNull(),
    goalId: text('goal_id').notNull(),
    text: text('text').notNull(),
    done: boolean('done').notNull().default(false),
    position: integer('position').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    foreignKey({
      columns: [table.userId, table.goalId],
      foreignColumns: [goals.userId, goals.id],
    }).onDelete('cascade'),
  ],
);

export const weeklyReviews = pgTable(
  'weekly_reviews',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    id: text('id').notNull(),
    text: text('text').notNull(),
    done: boolean('done').notNull().default(false),
    position: integer('position').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.userId, table.id] })],
);
