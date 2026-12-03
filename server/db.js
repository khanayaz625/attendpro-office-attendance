import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'attendance.db');

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      manager_name TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
      designation TEXT NOT NULL,
      joining_date TEXT NOT NULL,
      shift_start TEXT DEFAULT '09:00',
      shift_end TEXT DEFAULT '17:30',
      working_hours_per_day REAL DEFAULT 8.5,
      salary_type TEXT NOT NULL DEFAULT 'monthly' CHECK (salary_type IN ('monthly', 'per_wash', 'per_unit')),
      salary_rate REAL NOT NULL DEFAULT 0,
      payout_day INTEGER NOT NULL DEFAULT 1,
      work_days TEXT DEFAULT 'Mon,Tue,Wed,Thu,Fri,Sat',
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
      address TEXT DEFAULT '',
      emergency_contact TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'employee')),
      employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      check_in TEXT,
      check_out TEXT,
      status TEXT NOT NULL DEFAULT 'Present' CHECK (status IN ('Present', 'Absent', 'Half Day', 'Late', 'On Leave')),
      working_hours REAL DEFAULT 0,
      overtime_hours REAL DEFAULT 0,
      units_count INTEGER DEFAULT 1,
      notes TEXT DEFAULT '',
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(employee_id, date)
    );

    CREATE TABLE IF NOT EXISTS attendance_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attendance_id INTEGER NOT NULL REFERENCES attendance(id) ON DELETE CASCADE,
      employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      changed_by_name TEXT DEFAULT '',
      previous_status TEXT,
      new_status TEXT,
      previous_check_in TEXT,
      new_check_in TEXT,
      previous_check_out TEXT,
      new_check_out TEXT,
      reason TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leaves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      leave_type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days_count INTEGER NOT NULL DEFAULT 1,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT NOT NULL DEFAULT 'AttendPro Technologies',
      company_email TEXT NOT NULL DEFAULT 'hr@attendpro.io',
      company_phone TEXT NOT NULL DEFAULT '+1 (555) 234-5678',
      company_address TEXT NOT NULL DEFAULT '450 Market Street, Suite 300, San Francisco, CA',
      working_days TEXT NOT NULL DEFAULT 'Mon,Tue,Wed,Thu,Fri',
      office_start_time TEXT NOT NULL DEFAULT '09:00',
      office_end_time TEXT NOT NULL DEFAULT '17:30',
      late_grace_minutes INTEGER NOT NULL DEFAULT 15,
      half_day_hours REAL NOT NULL DEFAULT 4.0,
      overtime_threshold_hours REAL NOT NULL DEFAULT 8.5,
      auto_mark_absent INTEGER NOT NULL DEFAULT 1,
      ntfy_topic TEXT NOT NULL DEFAULT 'attendpro-office-alerts',
      notification_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS office_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('fee_collected', 'expense')),
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

export default db;
