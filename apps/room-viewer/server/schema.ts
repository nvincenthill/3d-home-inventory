import { bigint, foreignKey, integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import type { Entry, Incident } from '../src/inventory/records';

export const rooms = pgTable('rooms', {
  id: text('id').primaryKey(),
  revision: integer('revision').notNull().default(0),
  incident: jsonb('incident').$type<Incident>().notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

const roomId = () => text('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' });

export const items = pgTable('items', {
  roomId: roomId(),
  id: text('id').notNull(),
  position: integer('position').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  location: text('location').notNull(),
  brand: text('brand').notNull(),
  model: text('model').notNull(),
  serial: text('serial').notNull(),
  description: text('description').notNull(),
  condition: text('condition').notNull(),
  bought: text('bought').notNull(),
  seller: text('seller').notNull(),
  quote: text('quote').notNull(),
  notes: text('notes').notNull(),
  source: text('source').notNull(),
  orderDate: text('order_date'),
  invoice: text('invoice'),
  orderLink: text('order_link'),
  quantity: integer('quantity').notNull(),
  stolen: integer('stolen').notNull(),
  // Cents up to 1e11 overflow a 32-bit integer.
  paid: bigint('paid', { mode: 'number' }),
  replacement: bigint('replacement', { mode: 'number' }),
  estimate: jsonb('estimate').$type<NonNullable<Entry['estimate']>>(),
  created: text('created').notNull(),
  updated: text('updated').notNull(),
}, table => [primaryKey({ columns: [table.roomId, table.id] })]);

export const evidence = pgTable('evidence', {
  roomId: text('room_id').notNull(),
  itemId: text('item_id').notNull(),
  position: integer('position').notNull(),
  name: text('name').notNull(),
  kind: text('kind').$type<Entry['evidence'][number]['kind']>().notNull(),
  sha256: text('sha256').notNull(),
  contentType: text('content_type').notNull(),
  size: integer('size').notNull(),
}, table => [
  primaryKey({ columns: [table.roomId, table.itemId, table.position] }),
  foreignKey({ columns: [table.roomId, table.itemId], foreignColumns: [items.roomId, items.id] }).onDelete('cascade'),
]);

export const roomImports = pgTable('room_imports', {
  roomId: roomId(),
  key: text('key').notNull(),
}, table => [primaryKey({ columns: [table.roomId, table.key] })]);

export const dismissedSources = pgTable('dismissed_sources', {
  roomId: roomId(),
  source: text('source').notNull(),
}, table => [primaryKey({ columns: [table.roomId, table.source] })]);
