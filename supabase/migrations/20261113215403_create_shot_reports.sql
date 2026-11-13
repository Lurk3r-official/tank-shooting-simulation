/*
# Create shot_reports table (single-tenant, no auth)

1. New Tables
- `shot_reports`
  - `id` (uuid, primary key)
  - `shooter_tank` (text, not null) — tank model that fired
  - `target_tank` (text, not null) — tank model that was hit
  - `ammo` (text, not null) — ammunition type id
  - `ammo_label` (text, not null)
  - `distance` (numeric, not null) — meters
  - `elevation` (numeric, not null) — gun angle degrees
  - `wind_speed` (numeric, not null)
  - `temperature` (numeric, not null)
  - `humidity` (numeric, not null)
  - `altitude` (numeric, not null)
  - `impact_speed` (numeric, not null)
  - `impact_angle` (numeric, not null)
  - `effective_armor` (numeric, not null)
  - `penetration` (numeric, not null)
  - `result` (text, not null) — penetrated / partial / ricochet / intercepted / blocked / miss
  - `era_triggered` (boolean, default false)
  - `aps_intercept` (boolean, default false)
  - `cook_off` (boolean, default false)
  - `crew_status` (jsonb) — snapshot of crew health
  - `module_damage` (jsonb) — list of damaged module labels
  - `travel_time` (numeric) — seconds
  - `created_at` (timestamp)

2. Security
- Enable RLS on `shot_reports`.
- Grant SELECT, INSERT, DELETE to anon + authenticated (this simulation has no sign-in; data is intentionally shared/demo data).
- Allow anon + authenticated to insert and read; delete allowed so users can clear their log.
*/

CREATE TABLE IF NOT EXISTS shot_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shooter_tank text NOT NULL,
  target_tank text NOT NULL,
  ammo text NOT NULL,
  ammo_label text NOT NULL,
  distance numeric NOT NULL,
  elevation numeric NOT NULL,
  wind_speed numeric NOT NULL,
  temperature numeric NOT NULL,
  humidity numeric NOT NULL,
  altitude numeric NOT NULL,
  impact_speed numeric NOT NULL,
  impact_angle numeric NOT NULL,
  effective_armor numeric NOT NULL,
  penetration numeric NOT NULL,
  result text NOT NULL,
  era_triggered boolean NOT NULL DEFAULT false,
  aps_intercept boolean NOT NULL DEFAULT false,
  cook_off boolean NOT NULL DEFAULT false,
  crew_status jsonb NOT NULL DEFAULT '[]'::jsonb,
  module_damage jsonb NOT NULL DEFAULT '[]'::jsonb,
  travel_time numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE shot_reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON shot_reports TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_shot_reports" ON shot_reports;
CREATE POLICY "anon_select_shot_reports" ON shot_reports
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_shot_reports" ON shot_reports;
CREATE POLICY "anon_insert_shot_reports" ON shot_reports
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_shot_reports" ON shot_reports;
CREATE POLICY "anon_delete_shot_reports" ON shot_reports
FOR DELETE TO anon, authenticated USING (true);
