-- Billing is removed: the product is free.
ALTER TABLE users DROP COLUMN IF EXISTS plan;
DROP TABLE IF EXISTS subscriptions;
