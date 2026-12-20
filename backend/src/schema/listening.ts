import { bigint, doublePrecision, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './users';

export const listeningEvents = pgTable('listening_events', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  eventId: uuid('event_id').notNull(),
  syncId: bigint('sync_id', { mode: 'bigint' }).notNull(),
  trackKey: text('track_key').notNull(),
  playedAt: doublePrecision('played_at').notNull(),
}, (table) => ({
  event: primaryKey({ columns: [table.userId, table.eventId] }),
  cursor: uniqueIndex('listening_events_user_id_sync_id_key').on(table.userId, table.syncId),
}));
