-- What the labyrinth remembers of everybody together: how many lamps burn on a board, and how each day went. Nothing about anybody.
CREATE TABLE IF NOT EXISTS lamps (at TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS days (day TEXT NOT NULL, floor INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, floor)) WITHOUT ROWID;
