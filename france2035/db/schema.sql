-- FRANCE 2035 — schéma de base de données (PostgreSQL 16 ; compatible Cloudflare D1/SQLite
-- moyennant le remplacement de JSONB par TEXT et de TIMESTAMPTZ par TEXT).
-- Schéma de CONCEPTION du référentiel statistique (DataPoint, mesures, réformes).
-- La base réellement utilisée depuis la v0.2 (comptes, espaces, documents, scénarios, audit) est
-- Cloudflare D1 : son schéma fait foi dans lib/core/schema.ts et migrations/0001_socle.sql.
-- Ce schéma reprend à l'identique le modèle validé par zod (lib/types.ts).

CREATE TABLE source (
  id            TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9-]+$'),
  name          TEXT NOT NULL,
  organisation  TEXT NOT NULL,
  url           TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('statistique','budgetaire','controle','parlement','international','juridique','ministere')),
  api           JSONB,
  licence       TEXT NOT NULL,
  integration   TEXT NOT NULL CHECK (integration IN ('manuelle','import-fichier','collecte-automatique'))
);

-- Une ligne par valeur ; chaque révision crée une nouvelle ligne (historisation), la précédente
-- est conservée et référencée par superseded_by.
CREATE TABLE data_point (
  id            TEXT NOT NULL,
  version       INTEGER NOT NULL DEFAULT 1,
  indicator     TEXT NOT NULL,
  label         TEXT NOT NULL,
  value         NUMERIC,                         -- NULL = non disponible (notes obligatoires)
  unit          TEXT NOT NULL,
  source_id     TEXT NOT NULL REFERENCES source(id),
  url           TEXT NOT NULL,
  publication   TEXT NOT NULL,
  published_at  TEXT NOT NULL CHECK (published_at ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  collected_at  DATE NOT NULL,
  period        TEXT NOT NULL,
  methodology   TEXT NOT NULL,
  perimeter     TEXT NOT NULL CHECK (perimeter IN ('etat','odac','asso','apul','apu','economie','autre')),
  kind          TEXT NOT NULL CHECK (kind IN ('officielle','estimation','projection','hypothese','calcul')),
  reliability   TEXT NOT NULL CHECK (reliability IN ('elevee','moyenne','faible')),
  notes         TEXT,
  superseded_by INTEGER,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, version),
  CHECK (value IS NOT NULL OR length(coalesce(notes, '')) > 0)
);
CREATE INDEX data_point_indicator ON data_point (indicator, period, perimeter);

CREATE TABLE program (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL,                      -- utilisateur authentifié (phase ultérieure)
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reform (
  id          TEXT PRIMARY KEY,
  program_id  TEXT NOT NULL REFERENCES program(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  domain      TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'brouillon' CHECK (status IN ('brouillon','analyse-en-cours','analyse-documentee','validation-juridique','validation-financiere','adoptee','executee')),
  sheet       JSONB NOT NULL,                    -- 18 rubriques de la fiche (voir reformSchema)
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE measure (
  id              TEXT PRIMARY KEY,
  reform_id       TEXT NOT NULL REFERENCES reform(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  type            TEXT NOT NULL CHECK (type IN ('depense','economie','recette')),
  perimeter       TEXT NOT NULL,
  certainty       TEXT NOT NULL CHECK (certainty IN ('certaine','probable','incertaine')),
  initial_cost    NUMERIC NOT NULL CHECK (initial_cost >= 0),
  annual_amount   NUMERIC NOT NULL CHECK (annual_amount >= 0),
  ramp_years      INTEGER NOT NULL CHECK (ramp_years BETWEEN 1 AND 10),
  transition_cost NUMERIC NOT NULL CHECK (transition_cost >= 0),
  start_year      INTEGER NOT NULL,
  base_keys       TEXT[] NOT NULL DEFAULT '{}',  -- assiettes : contrôle des doubles comptages
  origin          TEXT NOT NULL DEFAULT 'manuel' CHECK (origin IN ('manuel','transformation-ia'))
);

CREATE TABLE observation (
  id          BIGSERIAL PRIMARY KEY,
  reform_id   TEXT NOT NULL REFERENCES reform(id) ON DELETE CASCADE,
  indicator   TEXT NOT NULL,
  observed_on DATE NOT NULL,
  value       NUMERIC NOT NULL,
  source      TEXT NOT NULL CHECK (length(source) > 0)
);

-- Traçabilité de toutes les modifications.
CREATE TABLE audit_log (
  id         BIGSERIAL PRIMARY KEY,
  at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor      TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  TEXT NOT NULL,
  action     TEXT NOT NULL,
  diff       JSONB
);
