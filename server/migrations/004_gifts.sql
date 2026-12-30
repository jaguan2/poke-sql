CREATE TABLE gifts (
  id text PRIMARY KEY,
  creator uuid REFERENCES accounts ON DELETE SET NULL,
  created timestamptz NOT NULL DEFAULT now(),
  reward jsonb NOT NULL,
  everyone boolean NOT NULL,
  starts timestamptz NOT NULL,
  expires timestamptz CHECK (expires > starts),
  retired boolean NOT NULL DEFAULT false,
  code_hash text UNIQUE,
  capacity integer CHECK (capacity IS NULL OR (capacity > 0 AND code_hash IS NOT NULL))
);
CREATE TABLE gift_targets (
  gift text REFERENCES gifts ON DELETE CASCADE,
  trainer uuid REFERENCES accounts ON DELETE CASCADE,
  PRIMARY KEY (gift, trainer)
);
CREATE TABLE gift_claims (
  gift text REFERENCES gifts ON DELETE CASCADE,
  trainer uuid REFERENCES accounts ON DELETE CASCADE,
  claimed timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (gift, trainer)
);
GRANT SELECT, INSERT ON gifts, gift_targets, gift_claims TO pokesql_app;
GRANT UPDATE (retired) ON gifts TO pokesql_app;
