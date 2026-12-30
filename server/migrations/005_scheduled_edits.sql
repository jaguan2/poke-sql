ALTER TABLE gifts ADD COLUMN revision integer NOT NULL DEFAULT 1;
GRANT UPDATE (reward, everyone, starts, expires, capacity, revision) ON gifts TO pokesql_app;
GRANT DELETE ON gift_targets TO pokesql_app;
CREATE INDEX gift_claim_history ON gift_claims (gift, claimed DESC, trainer);
