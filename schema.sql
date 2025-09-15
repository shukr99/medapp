-- users: админҳо (username unique, password_hash)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- workers (медкнижкаҳо)
CREATE TABLE IF NOT EXISTS workers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  org TEXT NOT NULL,
  start_date DATE NOT NULL,
  duration_months INTEGER NOT NULL,
  created_by INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- conclusions (хулосаҳо)
CREATE TABLE IF NOT EXISTS conclusions (
  id SERIAL PRIMARY KEY,
  name TEXT,
  role TEXT,
  org TEXT NOT NULL,
  start_date DATE NOT NULL,
  duration_months INTEGER NOT NULL,
  created_by INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);