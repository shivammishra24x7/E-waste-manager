const path = require("path");
const fs = require("fs");
const { DatabaseSync } = require("node:sqlite");

let dbInstance = null;

function resolveDbPath() {
  const configured = process.env.DB_PATH || "./database/waste_manager.db";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(__dirname, "..", configured);
}

/**
 * Initialize and return the singleton SQLite database connection.
 */
function getDb() {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = resolveDbPath();
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");

  initializeSchema(db);
  dbInstance = db;
  return dbInstance;
}

/**
 * Create tables and indexes if they do not already exist.
 */
function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE,
      mobile_number TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('seller', 'kabadiwala', 'recycler')),
      city TEXT NOT NULL DEFAULT 'Jaipur',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK(email IS NOT NULL OR mobile_number IS NOT NULL)
    );

    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK(category IN ('Paper', 'Plastic', 'Metal', 'E-waste', 'Rubber', 'Other')),
      unit TEXT NOT NULL DEFAULT '/kg',
      icon TEXT NOT NULL DEFAULT '♻',
      description TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS city_localities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT NOT NULL,
      locality TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      UNIQUE(city, locality)
    );

    CREATE TABLE IF NOT EXISTS scrap_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_id INTEGER NOT NULL,
      city TEXT NOT NULL,
      price_per_unit REAL NOT NULL CHECK(price_per_unit >= 0),
      is_demo_rate INTEGER NOT NULL DEFAULT 1,
      last_updated TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE,
      UNIQUE(material_id, city)
    );

    CREATE TABLE IF NOT EXISTS pickup_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT NOT NULL UNIQUE,
      customer_id INTEGER,
      assigned_kabadiwala_id INTEGER,
      customer_name TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Jaipur',
      locality TEXT NOT NULL,
      material_category TEXT NOT NULL,
      quantity TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'in_progress', 'completed', 'rejected', 'cancelled')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (assigned_kabadiwala_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY,
      sess TEXT NOT NULL,
      expired INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_prices_city ON scrap_prices(city);
    CREATE INDEX IF NOT EXISTS idx_pickups_customer ON pickup_requests(customer_id);
    CREATE INDEX IF NOT EXISTS idx_pickups_kabadiwala ON pickup_requests(assigned_kabadiwala_id);
    CREATE INDEX IF NOT EXISTS idx_pickups_status ON pickup_requests(status);
    CREATE INDEX IF NOT EXISTS idx_sessions_expired ON sessions(expired);
  `);
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  getDb,
  closeDb,
  resolveDbPath,
};
