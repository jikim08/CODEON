CREATE TABLE contests (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  organizer TEXT NOT NULL,
  category TEXT NOT NULL,
  start TEXT NOT NULL,
  deadline TEXT NOT NULL,
  eligibility TEXT NOT NULL,
  prize TEXT NOT NULL,
  format TEXT NOT NULL,
  description TEXT NOT NULL,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  verifiedAt TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE metadata (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
