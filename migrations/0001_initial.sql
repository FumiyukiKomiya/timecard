-- スタッフ
CREATE TABLE staff (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 勤務（出勤〜退勤を1行で持つ）。時刻は UTC の ISO 8601 文字列
CREATE TABLE shifts (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id            INTEGER NOT NULL REFERENCES staff(id),
  clock_in_at         TEXT    NOT NULL,
  clock_in_lat        REAL,
  clock_in_lng        REAL,
  clock_in_accuracy   REAL,
  clock_out_at        TEXT,
  clock_out_lat       REAL,
  clock_out_lng       REAL,
  clock_out_accuracy  REAL,
  edited              INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX shifts_staff_in ON shifts(staff_id, clock_in_at);
CREATE INDEX shifts_in ON shifts(clock_in_at);
-- 1人につき「勤務中（未退勤）」は1件まで
CREATE UNIQUE INDEX shifts_one_open ON shifts(staff_id) WHERE clock_out_at IS NULL;
