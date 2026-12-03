/**
 * Schéma relationnel du socle (Cloudflare D1 / SQLite). Une instruction par élément : D1 n'accepte
 * pas plusieurs instructions dans une requête préparée. Toutes les instructions sont idempotentes
 * (IF NOT EXISTS) : l'application les rejoue au premier accès de chaque instance.
 * Le fichier migrations/0001_socle.sql est généré à partir de cette liste (tests/schema.test.ts
 * vérifie qu'ils restent identiques).
 *
 * Séparation des données :
 *  - données personnelles : users, sessions, notifications, et tout contenu d'un espace « personnel » ;
 *  - espaces institutionnels : workspaces.kind = 'institution', accès par memberships ;
 *  - données publiques : instantané versionné des séries (fichiers), documents explicitement publiés.
 */
export const SCHEMA_VERSION = 1;

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, password_hash TEXT NOT NULL, platform_role TEXT NOT NULL DEFAULT 'membre' CHECK (platform_role IN ('membre','admin')), created_at TEXT NOT NULL, deleted_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, user_agent TEXT)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('personnel','institution')), name TEXT NOT NULL, organisation_type TEXT, description TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_at TEXT NOT NULL, archived_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS memberships (workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK (role IN ('proprietaire','administrateur','editeur','lecteur')), created_at TEXT NOT NULL, PRIMARY KEY (workspace_id, user_id))`,
  `CREATE INDEX IF NOT EXISTS memberships_user ON memberships (user_id)`,
  `CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL CHECK (kind IN ('etude','reforme','scenario','recherche','rapport')), status TEXT NOT NULL DEFAULT 'en-cours' CHECK (status IN ('en-cours','en-revue','termine','archive')), version INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS projects_ws ON projects (workspace_id)`,
  `CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, project_id TEXT REFERENCES projects(id) ON DELETE SET NULL, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', source_url TEXT, classification TEXT NOT NULL DEFAULT 'interne' CHECK (classification IN ('interne','confidentiel')), published_at TEXT, published_by TEXT, version INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS documents_ws ON documents (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS documents_public ON documents (published_at)`,
  `CREATE TABLE IF NOT EXISTS scenarios (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, project_id TEXT REFERENCES projects(id) ON DELETE SET NULL, title TEXT NOT NULL, calc_id TEXT NOT NULL, inputs TEXT NOT NULL, last_run_id TEXT, version INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS scenarios_ws ON scenarios (workspace_id)`,
  `CREATE TABLE IF NOT EXISTS calc_runs (id TEXT PRIMARY KEY, workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE, scenario_id TEXT, calc_id TEXT NOT NULL, calc_version TEXT NOT NULL, input_hash TEXT NOT NULL, result_hash TEXT NOT NULL, trace TEXT NOT NULL, created_by TEXT, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS calc_runs_ws ON calc_runs (workspace_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS revisions (id TEXT PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, version INTEGER NOT NULL, data TEXT NOT NULL, author_id TEXT, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS revisions_entity ON revisions (entity_type, entity_id, version)`,
  `CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', link TEXT, read_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS notifications_user ON notifications (user_id, read_at)`,
  `CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, at TEXT NOT NULL, actor_id TEXT, workspace_id TEXT, action TEXT NOT NULL, entity_type TEXT, entity_id TEXT, detail TEXT)`,
  `CREATE INDEX IF NOT EXISTS audit_ws ON audit_log (workspace_id, at)`,
  `CREATE TABLE IF NOT EXISTS connector_checks (id TEXT PRIMARY KEY, connector_id TEXT NOT NULL, status TEXT NOT NULL, probe_url TEXT, detail TEXT NOT NULL, duration_ms INTEGER NOT NULL, checked_at TEXT NOT NULL, checked_by TEXT)`,
  `CREATE INDEX IF NOT EXISTS connector_checks_c ON connector_checks (connector_id, checked_at)`,
];
