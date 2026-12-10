CREATE TABLE clinics (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  name_ja TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE branches (
  id INTEGER PRIMARY KEY,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name_ja TEXT NOT NULL,
  name_ko TEXT,
  UNIQUE (clinic_id, name_ja)
);
CREATE TABLE assets (
  id INTEGER PRIMARY KEY,
  clinic_id INTEGER REFERENCES clinics(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('background','title','other')),
  path TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
-- clinic_id가 NULL이면 모든 클리닉에서 고를 수 있는 기본 템플릿(builtin = 1)
CREATE TABLE templates (
  id INTEGER PRIMARY KEY,
  clinic_id INTEGER REFERENCES clinics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  frame TEXT NOT NULL CHECK (frame IN ('a','b','c')),
  theme_json TEXT NOT NULL,
  text_sizes_json TEXT NOT NULL,
  builtin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX templates_name ON templates (ifnull(clinic_id, 0), name);
CREATE TABLE projects (
  id INTEGER PRIMARY KEY,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  template_id INTEGER REFERENCES templates(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  frame TEXT NOT NULL CHECK (frame IN ('a','b','c')),
  sheet_input TEXT,
  sheet_json TEXT,
  theme_json TEXT NOT NULL,
  text_sizes_json TEXT NOT NULL,
  layout_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX projects_clinic ON projects (clinic_id, updated_at);
