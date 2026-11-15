/*
# Create custom_tanks table

1. New Tables
- `custom_tanks`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `name` (text, not null) — player-facing tank name
  - `base_model` (text, not null) — one of t90m | m1a2 | leopard2a7v, silhouette + interior inherited from this
  - `config` (jsonb, not null) — full design: per-zone armor layer stacks (material + thickness), sloper angles, crew/module layout flags
  - `created_at` (timestamptz, default now())
2. Security
- Enable RLS on `custom_tanks`.
- Grant SELECT/INSERT/DELETE to anon + authenticated (single-tenant app with no sign-in; data intentionally shared).
- Three separate policies (read / insert / delete) scoped `TO anon, authenticated` with USING/WITH CHECK (true).
*/

CREATE TABLE IF NOT EXISTS custom_tanks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  base_model text NOT NULL,
  config jsonb NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE custom_tanks ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON custom_tanks TO anon, authenticated;

DROP POLICY IF EXISTS "custom_tanks_select" ON custom_tanks;
CREATE POLICY "custom_tanks_select" ON custom_tanks
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "custom_tanks_insert" ON custom_tanks;
CREATE POLICY "custom_tanks_insert" ON custom_tanks
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "custom_tanks_delete" ON custom_tanks;
CREATE POLICY "custom_tanks_delete" ON custom_tanks
FOR DELETE TO anon, authenticated USING (true);
