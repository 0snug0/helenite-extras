// The whole database, also the tables that later parts fill. Times are milliseconds, lists and objects are JSON, booleans 0 or 1.
// A change after the first release is a new entry in MIGRATIONS, never an edit of an old one.

export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE message (
    id TEXT PRIMARY KEY,                 -- helenite.app's id
    sent_to TEXT NOT NULL,               -- the Helenite address it arrived at
    envelope_from TEXT NOT NULL,
    at INTEGER NOT NULL,
    size INTEGER NOT NULL,
    auth TEXT NOT NULL,                  -- JSON: spf, dmarc, dkim
    message_id TEXT,                     -- NULL: no such header, here and below
    in_reply_to TEXT,
    refs TEXT NOT NULL,                  -- JSON list, oldest first
    auto_submitted TEXT NOT NULL,        -- JSON list: [] is no header, [""] an empty one
    from_all TEXT NOT NULL,              -- JSON list of { name, address }
    to_all TEXT NOT NULL,
    cc_all TEXT NOT NULL,
    date INTEGER,
    subject TEXT NOT NULL,
    text TEXT NOT NULL,
    raw BLOB NOT NULL,
    list INTEGER NOT NULL,
    unreadable INTEGER NOT NULL,
    spam INTEGER NOT NULL,
    unforwarded INTEGER NOT NULL,
    bundle TEXT,
    thread_id TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    snoozed_until INTEGER,
    done_at INTEGER,
    opened_at INTEGER
  ) STRICT;
  CREATE INDEX message_at ON message (at);
  CREATE INDEX message_message_id ON message (message_id);
  CREATE INDEX message_thread ON message (thread_id);

  -- Answers to commands, saved before they are sent (HELENITEEX-229).
  CREATE TABLE answer (
    id INTEGER PRIMARY KEY,
    thread_id TEXT NOT NULL,
    command_id TEXT REFERENCES message (id),  -- the message it answers
    from_address TEXT NOT NULL,
    subject TEXT NOT NULL,
    text TEXT NOT NULL,
    message_id TEXT,                     -- NULL until it is sent
    state TEXT NOT NULL CHECK (state IN ('sending', 'sent', 'failed', 'unknown')),
    reason TEXT,
    at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX answer_thread ON answer (thread_id);
  CREATE INDEX answer_message_id ON answer (message_id);

  -- One row per command that ran, written before it runs. The same Message-ID cannot be in it twice.
  CREATE TABLE command (
    id TEXT PRIMARY KEY REFERENCES message (id),
    message_id TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,
    state TEXT NOT NULL,
    reason TEXT,
    ticket_id TEXT,
    at INTEGER NOT NULL
  ) STRICT;

  -- Messages being written, and what became of them (HELENITEEX-227). The ids are in send/drafts.ts.
  CREATE TABLE draft (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,            -- this message alone: Resend sends one key once
    kind TEXT NOT NULL CHECK (kind IN ('new', 'reply', 'forward')),
    source_id TEXT REFERENCES message (id),   -- the message it replies to or forwards
    to_line TEXT NOT NULL,
    subject TEXT NOT NULL,
    text TEXT NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('draft', 'gmail', 'sent')),  -- gmail: a draft there, which the user sends
    web_url TEXT,                        -- where Gmail shows it
    updated_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX draft_source ON draft (source_id);

  -- Next steps offered under a message (HELENITEEX-230).
  CREATE TABLE suggestion (
    id INTEGER PRIMARY KEY,
    source_id TEXT NOT NULL REFERENCES message (id),
    position INTEGER NOT NULL,
    kind TEXT NOT NULL,
    args TEXT NOT NULL,                  -- JSON
    result TEXT,                         -- what it found, once clicked
    at INTEGER NOT NULL,
    UNIQUE (source_id, position)
  ) STRICT;

  -- The newsletter digest (HELENITEEX-231).
  CREATE TABLE digest (
    id INTEGER PRIMARY KEY,
    at INTEGER NOT NULL,
    picks TEXT NOT NULL,                 -- JSON
    reason TEXT NOT NULL,
    covers TEXT NOT NULL                 -- JSON list of message ids
  ) STRICT;

  -- The user's own bundles; the first that fits decides (HELENITEEX-226, HELENITEEX-228). NULL: does not matter.
  CREATE TABLE bundle_rule (
    id INTEGER PRIMARY KEY,
    position INTEGER NOT NULL,
    bundle TEXT NOT NULL,
    from_like TEXT,
    subject_like TEXT,
    sent_to TEXT,
    list INTEGER
  ) STRICT;

  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
  `,
];
