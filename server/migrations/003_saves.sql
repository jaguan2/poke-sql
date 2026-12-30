CREATE TABLE trainer_saves (
  account_id uuid PRIMARY KEY REFERENCES accounts ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  progress json NOT NULL CHECK (json_typeof(progress) = 'object'),
  collection json,
  workspace bytea CHECK (octet_length(workspace) <= 16777216)
);
GRANT SELECT, INSERT, UPDATE ON trainer_saves TO pokesql_app;
