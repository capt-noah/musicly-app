import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { db } from '../db';
import { listeningEvents } from '../schema/listening';

type Event = { id: string; trackKey: string; playedAt: number };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limit = 100;
const largestCursor = 9223372036854775807n;

export function parseListeningBatch(input: unknown): Event[] | undefined {
  if (!Array.isArray(input) || input.length < 1 || input.length > limit) return;
  const events = new Map<string, Event>();
  for (const row of input) {
    if (!row || typeof row !== 'object') return;
    const { id, trackKey, playedAt } = row;
    if (typeof id !== 'string' || !uuid.test(id)
        || typeof trackKey !== 'string' || trackKey.includes('\0')
        || !trackKey.length || Buffer.byteLength(trackKey) > 8192
        || typeof playedAt !== 'number' || !Number.isFinite(playedAt)
        || playedAt < 0 || playedAt > 253402300799) return;
    const key = id.toLowerCase();
    const prior = events.get(key);
    if (prior && (prior.trackKey !== trackKey || prior.playedAt !== playedAt)) return;
    events.set(key, { id: key, trackKey, playedAt });
  }
  return [...events.values()];
}

export function parseListeningCursor(input: unknown): bigint | undefined {
  if (input === undefined) return 0n;
  if (typeof input !== 'string' || !/^\d{1,19}$/.test(input)) return;
  const cursor = BigInt(input);
  if (cursor <= largestCursor) return cursor;
}

export async function saveListeningEvents(userId: string, events: Event[]): Promise<string[]> {
  return db.transaction(async (tx) => {
    // Serialize writes for this account before assigning cursors. A newer cursor
    // can never become visible before an older in-flight write for the same user.
    await tx.execute(sql`select id from public.users where id = ${userId} for no key update`);
    const tuples = events.map((event) => sql`(${userId}, ${event.id}, ${event.trackKey}, ${event.playedAt})`);
    await tx.execute(sql`
      insert into public.listening_events (user_id, event_id, track_key, played_at)
      values ${sql.join(tuples, sql`, `)}
      on conflict (user_id, event_id) do nothing
    `);
    return events.map((event) => event.id);
  });
}

export async function readListeningEvents(userId: string, cursor: bigint) {
  const rows = await db.select({
    id: listeningEvents.eventId,
    trackKey: listeningEvents.trackKey,
    playedAt: listeningEvents.playedAt,
    syncId: listeningEvents.syncId,
  }).from(listeningEvents)
    .where(and(eq(listeningEvents.userId, userId), gt(listeningEvents.syncId, cursor)))
    .orderBy(asc(listeningEvents.syncId))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  return {
    events: page.map(({ id, trackKey, playedAt }) => ({ id, trackKey, playedAt })),
    cursor: (page.at(-1)?.syncId ?? cursor).toString(),
    hasMore: rows.length > limit,
  };
}
