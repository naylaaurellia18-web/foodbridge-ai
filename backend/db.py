import os
import sqlite3
from datetime import datetime, timedelta, timezone

DB_PATH = os.path.join(os.path.dirname(__file__), "foodbridge.db")


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _column_exists(conn, table, column):
    cols = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return any(c["name"] == column for c in cols)


def init_db():
    conn = get_conn()
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            role TEXT NOT NULL DEFAULT 'admin',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS mbg_donors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            address TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            contact TEXT
        );

        CREATE TABLE IF NOT EXISTS recipients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            address TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            capacity INTEGER NOT NULL,
            need INTEGER NOT NULL,
            contact TEXT
        );

        CREATE TABLE IF NOT EXISTS tps_locations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            address TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS food_surplus (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            donor_id INTEGER NOT NULL,
            food_name TEXT NOT NULL,
            portions INTEGER NOT NULL,
            production_time TEXT NOT NULL,
            expiry_time TEXT NOT NULL,
            lat REAL,
            lon REAL,
            eligibility TEXT,
            status TEXT NOT NULL DEFAULT 'PENDING',
            created_at TEXT NOT NULL,
            FOREIGN KEY (donor_id) REFERENCES mbg_donors(id)
        );

        CREATE TABLE IF NOT EXISTS pending_matching (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            food_id INTEGER NOT NULL UNIQUE,
            status TEXT NOT NULL DEFAULT 'READY_TO_MATCH',
            created_at TEXT NOT NULL,
            FOREIGN KEY (food_id) REFERENCES food_surplus(id)
        );

        CREATE TABLE IF NOT EXISTS distribution_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            food_id INTEGER NOT NULL,
            donor_id INTEGER NOT NULL,
            destination_type TEXT NOT NULL,
            destination_id INTEGER,
            destination_name TEXT,
            distance_km REAL,
            portions INTEGER NOT NULL,
            status TEXT NOT NULL,
            reason TEXT,
            scheduled_at TEXT,
            delivered_at TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (food_id) REFERENCES food_surplus(id),
            FOREIGN KEY (donor_id) REFERENCES mbg_donors(id)
        );
        """
    )

    # seed only when empty
    count = cur.execute("SELECT COUNT(*) AS c FROM mbg_donors").fetchone()["c"]
    if count == 0:
        _seed(cur)

    conn.commit()
    conn.close()


def _seed(cur):
    now = datetime.now(timezone.utc).isoformat()

    cur.executemany(
        "INSERT INTO users (name, email, role, created_at) VALUES (?, ?, ?, ?)",
        [
            ("Admin FoodBridge", "admin@foodbridge.id", "admin", now),
            ("Operator MBG", "operator@foodbridge.id", "operator", now),
        ],
    )

    # 4 SPPG/dapur MBG contoh di Jakarta Timur, dekat sebaran panti pada peta GIS
    cur.executemany(
        "INSERT INTO mbg_donors (name, address, lat, lon, contact) VALUES (?, ?, ?, ?, ?)",
        [
            ("SPPG Cakung (demo)", "Cakung, Jakarta Timur", -6.1830, 106.9485, "0812-1000-0001"),
            ("SPPG Rawamangun (demo)", "Pulo Gadung / Rawamangun, Jakarta Timur", -6.1955, 106.8865, "0812-1000-0002"),
            ("SPPG Duren Sawit (demo)", "Duren Sawit, Jakarta Timur", -6.2355, 106.9145, "0812-1000-0003"),
            ("SPPG Makasar (demo)", "Makasar / Halim, Jakarta Timur", -6.2645, 106.8805, "0812-1000-0004"),
        ],
    )

    # 5 panti asuhan nyata di Jakarta Timur (koordinat publik; kapasitas/kebutuhan contoh)
    cur.executemany(
        "INSERT INTO recipients (name, address, lat, lon, capacity, need, contact) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            ("Panti Istana Yatim YDKJT (Cakung)", "Jl. Tambun Rengas, Cakung Timur, Jakarta Timur", -6.176129, 106.962438, 120, 60, "0813-2001"),
            ("Panti Yatim & Dhuafa Mizan Amanah (Pondok Bambu)", "Pondok Bambu, Duren Sawit, Jakarta Timur", -6.23770, 106.90516, 80, 50, "0813-2002"),
            ("PYI Yatim & Zakat Cab. Kebon Pala Halim", "Kebon Pala, Makasar, Jakarta Timur", -6.26690, 106.88282, 100, 80, "0813-2003"),
            ("Panti Yatim Indonesia Cab. Rawamangun", "Rawamangun, Pulo Gadung, Jakarta Timur", -6.19289, 106.88584, 60, 40, "0813-2004"),
            ("Panti Yatim Indonesia Cab. Duren Sawit", "Duren Sawit, Jakarta Timur", -6.23430, 106.91630, 150, 70, "0813-2005"),
        ],
    )

    # 3 TPS contoh di Jakarta Timur
    cur.executemany(
        "INSERT INTO tps_locations (name, address, lat, lon) VALUES (?, ?, ?, ?)",
        [
            ("TPS Cakung (contoh)", "Cakung, Jakarta Timur", -6.1835, 106.9475),
            ("TPS Matraman (contoh)", "Matraman, Jakarta Timur", -6.2035, 106.8645),
            ("TPS Duren Sawit (contoh)", "Duren Sawit, Jakarta Timur", -6.2360, 106.9190),
        ],
    )


def row_to_dict(row):
    if row is None:
        return None
    return dict(row)


def rows_to_dicts(rows):
    return [dict(r) for r in rows]
