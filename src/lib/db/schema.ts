import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { GAME_PLATFORMS } from "@/constants/sync/game-platforms";
import type {
  Arc,
  Edition,
  GameAuthored,
  GameIgdb,
  GameMarket,
  GameSources,
  StoreKind,
  Tier,
} from "@/types/canon/canon";
import type { ScreenEntry, ScreenGroup } from "@/types/canon/screen";
import type { RequestKind, RequestStatus } from "@/types/requests/request";

/**
 * Canon data in Neon Postgres — 126 franchises, 690 games, 6 screen chronologies.
 *
 * Column types mirror `src/types/canon/canon.ts` through `$type<T>()`, so the
 * database and the app agree by construction and a read needs no mapping layer.
 * The `Game` and `Franchise` interfaces are the contract every component is
 * written against, so a store matching them keeps a change of database confined
 * to the loader — which is what made swapping one out cheap.
 *
 * The composite sub-objects — editions, market, igdb, sources, arcs, and the
 * screen groups and entries — stay as `jsonb` rather than being normalised into
 * their own tables. They are read and written whole, never queried across, and
 * never joined on. Six more tables would buy nothing but joins.
 *
 * `order` is a reserved word in SQL, so the columns are named `sort_order` and
 * mapped back to `order` in TypeScript. The alternative is quoting the
 * identifier in every hand-written statement, which works right up until the
 * one place someone forgets.
 */

export const franchises = pgTable(
  "franchises",
  {
    id: text("id").primaryKey(),
    order: integer("sort_order").notNull(),
    name: text("name").notNull(),
    scope: text("scope").notNull(),
    caveat: text("caveat").notNull(),
    /** Present only where a franchise splits into storylines that stand alone. */
    arcs: jsonb("arcs").$type<Arc[]>(),
  },
  (table) => [index("franchises_order_idx").on(table.order)],
);

export const games = pgTable(
  "games",
  {
    id: text("id").primaryKey(),
    franchiseId: text("franchise_id")
      .notNull()
      .references(() => franchises.id, { onDelete: "cascade" }),
    order: integer("sort_order").notNull(),
    /** Matches an `arcs[].id` on the parent franchise, where it has arcs. */
    arc: text("arc"),
    title: text("title").notNull(),
    year: integer("year").notNull(),
    version: text("version").notNull(),
    platform: text("platform").notNull(),
    msrp: text("msrp").notNull(),
    /** Double rather than integer: playtimes are not whole hours. */
    hours: doublePrecision("hours"),
    tier: text("tier").$type<Tier>().notNull(),
    starter: boolean("starter").notNull(),
    store: text("store").$type<StoreKind>().notNull(),
    query: text("query").notNull(),
    storefront: text("storefront").notNull(),
    note: text("note").notNull(),
    editions: jsonb("editions").$type<Edition[]>().notNull(),
    sources: jsonb("sources").$type<GameSources>(),
    market: jsonb("market").$type<GameMarket>(),
    igdb: jsonb("igdb").$type<GameIgdb>(),
    authored: jsonb("authored").$type<GameAuthored>(),
  },
  // Compound, so a franchise's games come back already in story order rather
  // than sorting 690 rows to find the dozen that were wanted.
  (table) => [index("games_franchise_order_idx").on(table.franchiseId, table.order)],
);

/**
 * Movies and series chronologies. Entries are nested rather than split into
 * their own table: a few hundred across a handful of rows, read whole, never queried across.
 */
export const screenFranchises = pgTable(
  "screen_franchises",
  {
    id: text("id").primaryKey(),
    order: integer("sort_order").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    /** Which merge source it came from. The two disagree about scope, and a
     *  reader deserves to know which chronology they are looking at. */
    source: text("source").notNull(),
    groups: jsonb("groups").$type<ScreenGroup[]>().notNull(),
    entries: jsonb("entries").$type<ScreenEntry[]>().notNull(),
  },
  (table) => [index("screen_franchises_order_idx").on(table.order)],
);

/**
 * Neon Auth's managed user table (PLAN.md section 12, N-8). Only the id is mirrored: it is the FK
 * target of `entries.user_id` and `lists.user_id`, and the app never selects from it (the managed
 * columns are camelCase and Neon's to change). Accounts, sessions and credentials live in
 * `neon_auth` and are never read here.
 */
export const neonAuthUser = pgSchema("neon_auth").table("user", {
  /** @classification neither */
  id: uuid("id").primaryKey(),
});

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/**
 * The app's fixed-window limiter, created by `db/migrations/0001_auth_tables.sql`, one atomic
 * upsert per request (PLAN.md D-11).
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    /** @classification personal — user id or client IP. */
    bucket: text("bucket").notNull(),
    /** @classification neither — epoch seconds. */
    windowStart: bigint("window_start", { mode: "number" }).notNull(),
    /** @classification neither */
    count: integer("count").notNull().default(0),
  },
  (table) => [
    primaryKey({ name: "rate_limits_pkey", columns: [table.bucket, table.windowStart] }),
    index("rate_limits_window_start_idx").on(table.windowStart),
  ],
);

/**
 * Domain tables, created by `db/migrations/0002_log_tables.sql` and mirrored here column for
 * column (PLAN.md section 4; status model in section 3). No FK to the catalog tables. Composite
 * FKs on `(id, user_id)` keep a link or list item from ever crossing owners.
 */

const KINDS_SQL = sql.raw("'movie', 'series', 'anime', 'manga', 'game'");
const EXT_SOURCES_SQL = sql.raw("'tmdb', 'omdb', 'mal', 'igdb'");
const STATUSES_SQL = sql.raw("'planned', 'in_progress', 'completed', 'on_hold', 'dropped'");
const SHELVES_SQL = sql.raw("'own', 'wishlist', 'trash'");
const STREAMING_PLATFORMS_SQL =
  "'netflix', 'primevideo', 'hotstar', 'zee5', 'hbomax', 'crunchyroll'";
const GAME_PLATFORMS_SQL = GAME_PLATFORMS.map((name) => `'${name}'`).join(", ");
const PLATFORMS_SQL = sql.raw(`${STREAMING_PLATFORMS_SQL}, ${GAME_PLATFORMS_SQL}`);

const deletedAt = () => timestamp("deleted_at", { withTimezone: true });

/** An https URL of at most 500 characters. A CHECK passes on NULL, so the column stays nullable. */
const httpsUrlCheck = (name: string, column: AnyPgColumn) =>
  check(name, sql`${column} LIKE 'https://%' AND char_length(${column}) <= 500`);

export const entries = pgTable(
  "entries",
  {
    /** @classification neither */
    id: uuid("id").primaryKey().defaultRandom(),
    /** @classification personal — owner id. */
    userId: uuid("user_id")
      .notNull()
      .references(() => neonAuthUser.id, { onDelete: "cascade" }),
    /** @classification neither — movie, series, anime, manga or game. */
    kind: text("kind").notNull(),
    /** @classification neither */
    title: text("title").notNull(),
    /** @classification neither — normalised title, the extension match key. */
    titleNorm: text("title_norm").notNull(),
    /** @classification neither */
    year: smallint("year"),
    /** @classification personal — canonical status (PLAN.md section 3). */
    status: text("status"),
    /** @classification personal — last-write-wins clock for sync. */
    statusAt: timestamp("status_at", { withTimezone: true }),
    /** @classification personal — games only: own, wishlist or trash. */
    shelf: text("shelf"),
    /** @classification personal */
    rating: smallint("rating"),
    /** @classification personal — last-write-wins clock for rating (migration 0006). */
    ratingAt: timestamp("rating_at", { withTimezone: true }),
    /** @classification personal */
    notes: text("notes").notNull().default(""),
    /** @classification personal — read whole; validated by the entries service. */
    progress: jsonb("progress").notNull().default({}),
    /** @classification personal — last-write-wins clock for progress.playMinutes (migration 0006). */
    playMinutesAt: timestamp("play_minutes_at", { withTimezone: true }),
    /** @classification personal */
    repeatCount: integer("repeat_count").notNull().default(0),
    /** @classification personal */
    device: text("device"),
    /** @classification personal */
    storefront: text("storefront"),
    /** @classification neither — catalog `games.id`, deliberately no FK. */
    gameId: text("game_id"),
    /** @classification neither */
    extSource: text("ext_source"),
    /** @classification neither */
    extId: text("ext_id"),
    /** @classification neither */
    imageUrl: text("image_url"),
    /** @classification personal */
    startedAt: timestamp("started_at", { withTimezone: true }),
    /** @classification personal */
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** @classification neither — episode or chapter count, NULL unknown (migration 0008). */
    progressTotal: integer("progress_total"),
    /** @classification personal — when the user archived it; NULL is live (migration 0007). */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    /** @classification neither — metadata lookup attempted, hit or miss (migration 0003). */
    enrichedAt: timestamp("enriched_at", { withTimezone: true }),
    /** @classification neither */
    createdAt: createdAt(),
    /** @classification neither */
    updatedAt: updatedAt(),
    /** @classification neither */
    deletedAt: deletedAt(),
  },
  (table) => [
    unique("entries_id_user_id_key").on(table.id, table.userId),
    check("entries_kind_check", sql`${table.kind} IN (${KINDS_SQL})`),
    check("entries_title_length", sql`char_length(${table.title}) BETWEEN 1 AND 160`),
    check("entries_status_check", sql`${table.status} IN (${STATUSES_SQL})`),
    check("entries_shelf_check", sql`${table.shelf} IN (${SHELVES_SQL})`),
    check("entries_shelf_game_only", sql`${table.shelf} IS NULL OR ${table.kind} = 'game'`),
    check("entries_rating_range", sql`${table.rating} BETWEEN 1 AND 10`),
    check("entries_notes_length", sql`char_length(${table.notes}) <= 4000`),
    check("entries_progress_object", sql`jsonb_typeof(${table.progress}) = 'object'`),
    check("entries_progress_total_check", sql`${table.progressTotal} BETWEEN 1 AND 100000`),
    check("entries_repeat_count_check", sql`${table.repeatCount} >= 0`),
    check("entries_ext_source_check", sql`${table.extSource} IN (${EXT_SOURCES_SQL})`),
    check("entries_ext_pair", sql`(${table.extSource} IS NULL) = (${table.extId} IS NULL)`),
    check("entries_ext_id_length", sql`char_length(${table.extId}) <= 64`),
    httpsUrlCheck("entries_image_url_check", table.imageUrl),
    uniqueIndex("entries_user_game_key")
      .on(table.userId, table.gameId)
      .where(sql`${table.gameId} IS NOT NULL AND ${table.deletedAt} IS NULL`),
    uniqueIndex("entries_user_ext_key")
      .on(table.userId, table.extSource, table.extId)
      .where(sql`${table.extId} IS NOT NULL AND ${table.deletedAt} IS NULL`),
    // The expected plans of the four hot queries are in the migration (DB-22).
    index("entries_library_idx")
      .on(table.userId, table.kind, table.status)
      .where(sql`${table.deletedAt} IS NULL`),
    index("entries_match_idx")
      .on(table.userId, table.titleNorm, table.kind)
      .where(sql`${table.deletedAt} IS NULL`),
    index("entries_sync_idx").on(table.userId, table.updatedAt, table.id),
    index("entries_deleted_at_idx").on(table.deletedAt).where(sql`${table.deletedAt} IS NOT NULL`),
  ],
);

/** Extension tile -> entry. */
export const entryLinks = pgTable(
  "entry_links",
  {
    /** @classification personal — owner id. */
    userId: uuid("user_id").notNull(),
    /** @classification neither */
    platform: text("platform").notNull(),
    /** @classification neither */
    platformId: text("platform_id").notNull(),
    /** @classification neither */
    entryId: uuid("entry_id").notNull(),
    /** @classification personal — viewing history. */
    url: text("url"),
    /** @classification neither */
    updatedAt: updatedAt(),
  },
  (table) => [
    primaryKey({
      name: "entry_links_pkey",
      columns: [table.userId, table.platform, table.platformId],
    }),
    foreignKey({
      name: "entry_links_entry_fkey",
      columns: [table.entryId, table.userId],
      foreignColumns: [entries.id, entries.userId],
    }).onDelete("cascade"),
    check("entry_links_platform_check", sql`${table.platform} IN (${PLATFORMS_SQL})`),
    check(
      "entry_links_platform_id_check",
      sql`char_length(${table.platformId}) <= 128 AND (${table.platformId} ~ '^[A-Za-z0-9_-]+$' OR (${table.platform} IN (${sql.raw(GAME_PLATFORMS_SQL)}) AND ${table.platformId} ~ '^[A-Za-z0-9._:!-]+$'))`,
    ),
    httpsUrlCheck("entry_links_url_check", table.url),
    index("entry_links_entry_id_idx").on(table.entryId),
  ],
);

export const lists = pgTable(
  "lists",
  {
    /** @classification neither */
    id: uuid("id").primaryKey().defaultRandom(),
    /** @classification personal — owner id. */
    userId: uuid("user_id")
      .notNull()
      .references(() => neonAuthUser.id, { onDelete: "cascade" }),
    /** @classification personal */
    name: text("name").notNull(),
    /** @classification personal */
    description: text("description").notNull().default(""),
    /** @classification neither */
    kinds: text("kinds").array().notNull().default(sql`'{}'`),
    /** @classification neither */
    createdAt: createdAt(),
    /** @classification neither */
    updatedAt: updatedAt(),
    /** @classification neither */
    deletedAt: deletedAt(),
  },
  (table) => [
    unique("lists_id_user_id_key").on(table.id, table.userId),
    check("lists_name_length", sql`char_length(${table.name}) BETWEEN 1 AND 80`),
    check("lists_description_length", sql`char_length(${table.description}) <= 500`),
    check("lists_kinds_check", sql`${table.kinds} <@ ARRAY[${KINDS_SQL}]::text[]`),
    uniqueIndex("lists_user_name_key")
      .on(table.userId, table.name)
      .where(sql`${table.deletedAt} IS NULL`),
    index("lists_user_updated_idx")
      .on(table.userId, table.updatedAt)
      .where(sql`${table.deletedAt} IS NULL`),
  ],
);

export const listItems = pgTable(
  "list_items",
  {
    /** @classification neither */
    id: uuid("id").primaryKey().defaultRandom(),
    /** @classification neither */
    listId: uuid("list_id").notNull(),
    /** @classification personal — owner id. */
    userId: uuid("user_id").notNull(),
    /** @classification neither */
    kind: text("kind").notNull(),
    /** @classification neither */
    title: text("title").notNull(),
    /** @classification neither */
    year: smallint("year"),
    /** @classification neither */
    extSource: text("ext_source"),
    /** @classification neither */
    extId: text("ext_id"),
    /** @classification neither */
    imageUrl: text("image_url"),
    /** @classification neither */
    sortOrder: integer("sort_order").notNull(),
    /** @classification neither */
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "list_items_list_fkey",
      columns: [table.listId, table.userId],
      foreignColumns: [lists.id, lists.userId],
    }).onDelete("cascade"),
    check("list_items_kind_check", sql`${table.kind} IN (${KINDS_SQL})`),
    check("list_items_title_length", sql`char_length(${table.title}) BETWEEN 1 AND 160`),
    check("list_items_ext_source_check", sql`${table.extSource} IN (${EXT_SOURCES_SQL})`),
    check("list_items_ext_pair", sql`(${table.extSource} IS NULL) = (${table.extId} IS NULL)`),
    check("list_items_ext_id_length", sql`char_length(${table.extId}) <= 64`),
    httpsUrlCheck("list_items_image_url_check", table.imageUrl),
    uniqueIndex("list_items_list_ext_key")
      .on(table.listId, table.extSource, table.extId)
      .where(sql`${table.extId} IS NOT NULL`),
    index("list_items_list_sort_idx").on(table.listId, table.sortOrder),
    index("list_items_user_ext_idx").on(table.userId, table.extSource, table.extId),
  ],
);

/** What visitors send from the form at the foot of the site (migration 0009). */
export const requests = pgTable(
  "requests",
  {
    /** @classification neither */
    id: uuid("id").primaryKey().defaultRandom(),
    /** @classification personal — sender id. */
    userId: uuid("user_id")
      .notNull()
      .references(() => neonAuthUser.id, { onDelete: "cascade" }),
    /** @classification personal — the sender's address when sent. */
    email: text("email").notNull(),
    /** @classification neither */
    kind: text("kind").$type<RequestKind>().notNull(),
    /** @classification personal — free text. */
    message: text("message").notNull(),
    /** @classification neither — same-site path the form was on. */
    pagePath: text("page_path").notNull(),
    /** @classification neither */
    status: text("status").$type<RequestStatus>().notNull().default("open"),
    /** @classification neither */
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "requests_kind_check",
      sql`${table.kind} IN ('watch-order', 'change', 'feature', 'other')`,
    ),
    check("requests_status_check", sql`${table.status} IN ('open', 'done')`),
    check("requests_email_length", sql`char_length(${table.email}) <= 320`),
    check("requests_message_length", sql`char_length(${table.message}) BETWEEN 10 AND 2000`),
    check("requests_page_path_length", sql`char_length(${table.pagePath}) BETWEEN 1 AND 200`),
    index("requests_status_created_idx").on(
      table.status,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    index("requests_user_id_idx").on(table.userId),
  ],
);
