import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from './db.js';
import { seedDatabase } from './seed.js';
import { JWT_SECRET, requireAuth, requireRole } from './middleware/auth.js';

seedDatabase();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function nowTimeStr() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function parseMinutes(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function calculateMetrics(checkIn, checkOut, settings) {
  let workingHours = 0;
  let overtimeHours = 0;
  let status = 'Present';

  const startMin = parseMinutes(settings?.office_start_time || '09:00');
  const grace = Number(settings?.late_grace_minutes ?? 15);
  const halfDayHours = Number(settings?.half_day_hours ?? 4.0);
  const otThreshold = Number(settings?.overtime_threshold_hours ?? 8.5);

  const inMin = parseMinutes(checkIn);
  const outMin = parseMinutes(checkOut);

  if (inMin !== null && outMin !== null && outMin > inMin) {
    workingHours = Number(((outMin - inMin) / 60).toFixed(2));
    overtimeHours = workingHours > otThreshold ? Number((workingHours - otThreshold).toFixed(2)) : 0;
  }

  if (inMin !== null) {
    if (workingHours > 0 && workingHours <= halfDayHours) {
      status = 'Half Day';
    } else if (inMin > startMin + grace) {
      status = 'Late';
    } else {
      status = 'Present';
    }
  }

  return { workingHours, overtimeHours, status };
}

// ==================== AUTH ====================
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'Your account is deactivated. Contact Super Admin.' });
  }

  const employee = user.employee_id
    ? db.prepare(`
        SELECT e.*, d.name as department_name
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.id = ?
      `).get(user.employee_id)
    : null;

  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    employee_id: user.employee_id,
  };

  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, user: { ...payload, employee } });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, employee_id, is_active FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const employee = user.employee_id
    ? db.prepare(`
        SELECT e.*, d.name as department_name
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.id = ?
      `).get(user.employee_id)
    : null;

  res.json({ user: { ...user, employee } });
});

// ==================== DASHBOARDS ====================
app.get('/api/dashboard/admin', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const today = todayStr();
  const totalEmployees = db.prepare("SELECT COUNT(*) as c FROM employees WHERE status = 'Active'").get().c;
  const todayRows = db.prepare(`
    SELECT a.*, e.full_name, e.employee_code, e.designation, e.photo_url, d.name as department_name
    FROM attendance a
    JOIN employees e ON a.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE a.date = ?
    ORDER BY a.check_in DESC
  `).all(today);

  const presentToday = todayRows.filter((r) => r.status === 'Present' || r.status === 'Late' || r.status === 'Half Day').length;
  const lateToday = todayRows.filter((r) => r.status === 'Late').length;
  const onLeaveToday = todayRows.filter((r) => r.status === 'On Leave').length;
  const absentToday = Math.max(0, totalEmployees - presentToday - onLeaveToday);
  const attendancePercentage = totalEmployees > 0 ? Math.round((presentToday / totalEmployees) * 100) : 0;

  // Weekly overview (last 7 days)
  const weeklyOverview = db.prepare(`
    SELECT date,
      SUM(CASE WHEN status IN ('Present', 'Late', 'Half Day') THEN 1 ELSE 0 END) as present,
      SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absent,
      SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END) as late
    FROM attendance
    WHERE date >= date('now', '-10 days')
    GROUP BY date
    ORDER BY date ASC
    LIMIT 7
  `).all();

  // Department-wise attendance today
  const departmentStats = db.prepare(`
    SELECT d.name as department,
      COUNT(DISTINCT e.id) as total,
      SUM(CASE WHEN a.status IN ('Present', 'Late', 'Half Day') THEN 1 ELSE 0 END) as present
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id AND e.status = 'Active'
    LEFT JOIN attendance a ON a.employee_id = e.id AND a.date = ?
    GROUP BY d.id
  `).all(today);

  // Recent activity
  const recentActivity = db.prepare(`
    SELECT a.id, a.date, a.check_in, a.check_out, a.status, e.full_name, e.employee_code, d.name as department_name
    FROM attendance a
    JOIN employees e ON a.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    ORDER BY a.date DESC, a.updated_at DESC
    LIMIT 8
  `).all();

  const pendingLeaves = db.prepare("SELECT COUNT(*) as c FROM leaves WHERE status = 'Pending'").get().c;

  res.json({
    kpis: {
      totalEmployees,
      presentToday,
      absentToday,
      lateToday,
      onLeaveToday,
      attendancePercentage,
      pendingLeaves,
    },
    weeklyOverview,
    departmentStats,
    recentActivity,
    todayList: todayRows,
  });
});

app.get('/api/dashboard/employee', requireAuth, (req, res) => {
  const empId = req.user.employee_id;
  if (!empId) return res.status(400).json({ error: 'No employee profile linked to this account' });

  const today = todayStr();
  const todayRecord = db.prepare('SELECT * FROM attendance WHERE employee_id = ? AND date = ?').get(empId, today);

  const monthPrefix = today.slice(0, 7);
  const monthlyRecords = db.prepare(`
    SELECT * FROM attendance
    WHERE employee_id = ? AND date LIKE ?
    ORDER BY date DESC
  `).all(empId, `${monthPrefix}%`);

  const summary = {
    present: monthlyRecords.filter((r) => r.status === 'Present').length,
    late: monthlyRecords.filter((r) => r.status === 'Late').length,
    halfDay: monthlyRecords.filter((r) => r.status === 'Half Day').length,
    absent: monthlyRecords.filter((r) => r.status === 'Absent').length,
    onLeave: monthlyRecords.filter((r) => r.status === 'On Leave').length,
    totalHours: Number(monthlyRecords.reduce((acc, r) => acc + (r.working_hours || 0), 0).toFixed(1)),
    overtimeHours: Number(monthlyRecords.reduce((acc, r) => acc + (r.overtime_hours || 0), 0).toFixed(1)),
  };

  const recentLeaves = db.prepare(`
    SELECT * FROM leaves WHERE employee_id = ? ORDER BY created_at DESC LIMIT 5
  `).all(empId);

  res.json({
    today: todayRecord || null,
    summary,
    recentAttendance: monthlyRecords.slice(0, 10),
    recentLeaves,
  });
});

// ==================== EMPLOYEES ====================
app.get('/api/employees', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { search = '', department_id = '', status = '' } = req.query;
  let query = `
    SELECT e.*, d.name as department_name
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE 1=1
  `;
  const params = [];
  if (search) {
    query += ' AND (e.full_name LIKE ? OR e.email LIKE ? OR e.employee_code LIKE ? OR e.designation LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s, s, s);
  }
  if (department_id) {
    query += ' AND e.department_id = ?';
    params.push(department_id);
  }
  if (status) {
    query += ' AND e.status = ?';
    params.push(status);
  }
  query += ' ORDER BY e.id DESC';
  res.json(db.prepare(query).all(...params));
});

app.get('/api/employees/:id', requireAuth, (req, res) => {
  const targetId = Number(req.params.id);
  if (req.user.role === 'employee' && req.user.employee_id !== targetId) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const emp = db.prepare(`
    SELECT e.*, d.name as department_name
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE e.id = ?
  `).get(targetId);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  res.json(emp);
});

app.post('/api/employees', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const {
    employee_code, full_name, email, phone, photo_url,
    department_id, designation, joining_date, shift_start,
    shift_end, working_hours_per_day, status, address, emergency_contact,
  } = req.body;

  if (!employee_code || !full_name || !email || !designation || !joining_date) {
    return res.status(400).json({ error: 'Employee ID, name, email, designation, and joining date are required' });
  }

  try {
    const result = db.prepare(`
      INSERT INTO employees (employee_code, full_name, email, phone, photo_url, department_id, designation, joining_date, shift_start, shift_end, working_hours_per_day, status, address, emergency_contact)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      employee_code, full_name, email.toLowerCase(), phone || '', photo_url || '',
      department_id || null, designation, joining_date, shift_start || '09:00',
      shift_end || '17:30', working_hours_per_day || 8.5, status || 'Active',
      address || '', emergency_contact || ''
    );
    const created = db.prepare('SELECT * FROM employees WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message.includes('UNIQUE') ? 'Employee ID or Email already exists' : err.message });
  }
});

app.put('/api/employees/:id', requireAuth, (req, res) => {
  const targetId = Number(req.params.id);
  if (req.user.role === 'employee' && req.user.employee_id !== targetId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(targetId);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });

  const b = req.body;
  // Employees can only update their own contact/profile fields
  if (req.user.role === 'employee') {
    db.prepare(`
      UPDATE employees SET full_name = ?, phone = ?, photo_url = ?, address = ?, emergency_contact = ?
      WHERE id = ?
    `).run(
      b.full_name ?? existing.full_name,
      b.phone ?? existing.phone,
      b.photo_url ?? existing.photo_url,
      b.address ?? existing.address,
      b.emergency_contact ?? existing.emergency_contact,
      targetId
    );
  } else {
    db.prepare(`
      UPDATE employees SET employee_code = ?, full_name = ?, email = ?, phone = ?, photo_url = ?, department_id = ?, designation = ?, joining_date = ?, shift_start = ?, shift_end = ?, working_hours_per_day = ?, status = ?, address = ?, emergency_contact = ?
      WHERE id = ?
    `).run(
      b.employee_code ?? existing.employee_code,
      b.full_name ?? existing.full_name,
      (b.email ?? existing.email).toLowerCase(),
      b.phone ?? existing.phone,
      b.photo_url ?? existing.photo_url,
      b.department_id ?? existing.department_id,
      b.designation ?? existing.designation,
      b.joining_date ?? existing.joining_date,
      b.shift_start ?? existing.shift_start,
      b.shift_end ?? existing.shift_end,
      b.working_hours_per_day ?? existing.working_hours_per_day,
      b.status ?? existing.status,
      b.address ?? existing.address,
      b.emergency_contact ?? existing.emergency_contact,
      targetId
    );
  }
  res.json(db.prepare('SELECT * FROM employees WHERE id = ?').get(targetId));
});

app.delete('/api/employees/:id', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  db.prepare('DELETE FROM employees WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ==================== DEPARTMENTS ====================
app.get('/api/departments', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT d.*, COUNT(e.id) as employee_count
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id AND e.status = 'Active'
    GROUP BY d.id
    ORDER BY d.name ASC
  `).all();
  res.json(rows);
});

app.post('/api/departments', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { name, code, description, manager_name } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'Department name and code are required' });
  try {
    const result = db.prepare('INSERT INTO departments (name, code, description, manager_name) VALUES (?, ?, ?, ?)')
      .run(name, code.toUpperCase(), description || '', manager_name || '');
    res.status(201).json(db.prepare('SELECT * FROM departments WHERE id = ?').get(result.lastInsertRowid));
  } catch (err) {
    res.status(400).json({ error: 'Department name or code already exists' });
  }
});

app.put('/api/departments/:id', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { name, code, description, manager_name } = req.body;
  db.prepare('UPDATE departments SET name = ?, code = ?, description = ?, manager_name = ? WHERE id = ?')
    .run(name, code.toUpperCase(), description || '', manager_name || '', req.params.id);
  res.json(db.prepare('SELECT * FROM departments WHERE id = ?').get(req.params.id));
});

app.delete('/api/departments/:id', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  db.prepare('DELETE FROM departments WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ==================== ATTENDANCE ====================
app.get('/api/attendance', requireAuth, (req, res) => {
  const { date, start_date, end_date, employee_id, department_id, status } = req.query;
  let query = `
    SELECT a.*, e.full_name, e.employee_code, e.designation, d.name as department_name
    FROM attendance a
    JOIN employees e ON a.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE 1=1
  `;
  const params = [];

  if (req.user.role === 'employee') {
    query += ' AND a.employee_id = ?';
    params.push(req.user.employee_id);
  } else if (employee_id) {
    query += ' AND a.employee_id = ?';
    params.push(employee_id);
  }

  if (date) {
    query += ' AND a.date = ?';
    params.push(date);
  }
  if (start_date) {
    query += ' AND a.date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND a.date <= ?';
    params.push(end_date);
  }
  if (department_id) {
    query += ' AND e.department_id = ?';
    params.push(department_id);
  }
  if (status) {
    query += ' AND a.status = ?';
    params.push(status);
  }

  query += ' ORDER BY a.date DESC, e.full_name ASC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/attendance/check-in', requireAuth, (req, res) => {
  const empId = req.user.employee_id;
  if (!empId) return res.status(400).json({ error: 'No employee profile linked' });

  const today = todayStr();
  const existing = db.prepare('SELECT * FROM attendance WHERE employee_id = ? AND date = ?').get(empId, today);
  if (existing && existing.check_in) {
    return res.status(400).json({ error: 'You have already checked in today' });
  }

  const checkIn = nowTimeStr();
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  const { status } = calculateMetrics(checkIn, null, settings);

  if (existing) {
    db.prepare('UPDATE attendance SET check_in = ?, status = ?, updated_at = datetime("now") WHERE id = ?')
      .run(checkIn, status, existing.id);
  } else {
    db.prepare('INSERT INTO attendance (employee_id, date, check_in, status) VALUES (?, ?, ?, ?)')
      .run(empId, today, checkIn, status);
  }

  res.json(db.prepare('SELECT * FROM attendance WHERE employee_id = ? AND date = ?').get(empId, today));
});

app.post('/api/attendance/check-out', requireAuth, (req, res) => {
  const empId = req.user.employee_id;
  if (!empId) return res.status(400).json({ error: 'No employee profile linked' });

  const today = todayStr();
  const existing = db.prepare('SELECT * FROM attendance WHERE employee_id = ? AND date = ?').get(empId, today);
  if (!existing || !existing.check_in) {
    return res.status(400).json({ error: 'Please check in first before checking out' });
  }
  if (existing.check_out) {
    return res.status(400).json({ error: 'You have already checked out today' });
  }

  const checkOut = nowTimeStr();
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  const { workingHours, overtimeHours, status } = calculateMetrics(existing.check_in, checkOut, settings);

  db.prepare(`
    UPDATE attendance SET check_out = ?, working_hours = ?, overtime_hours = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(checkOut, workingHours, overtimeHours, status, existing.id);

  res.json(db.prepare('SELECT * FROM attendance WHERE id = ?').get(existing.id));
});

app.post('/api/attendance', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { employee_id, date, check_in, check_out, status, notes, reason, units_count } = req.body;
  if (!employee_id || !date) {
    return res.status(400).json({ error: 'Employee and date are required' });
  }

  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  const metrics = calculateMetrics(check_in, check_out, settings);
  const finalStatus = status || metrics.status;
  const units = Number(units_count ?? 1);

  const existing = db.prepare('SELECT * FROM attendance WHERE employee_id = ? AND date = ?').get(employee_id, date);
  if (existing) {
    db.prepare(`
      UPDATE attendance SET check_in = ?, check_out = ?, status = ?, working_hours = ?, overtime_hours = ?, units_count = ?, notes = ?, updated_by = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(check_in || null, check_out || null, finalStatus, metrics.workingHours, metrics.overtimeHours, units, notes || '', req.user.id, existing.id);

    db.prepare(`
      INSERT INTO attendance_audit_logs (attendance_id, employee_id, changed_by, changed_by_name, previous_status, new_status, previous_check_in, new_check_in, previous_check_out, new_check_out, reason)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      existing.id, employee_id, req.user.id, req.user.name,
      existing.status, finalStatus, existing.check_in, check_in || null,
      existing.check_out, check_out || null, reason || 'Admin manual update'
    );

    return res.json(db.prepare('SELECT * FROM attendance WHERE id = ?').get(existing.id));
  }

  const result = db.prepare(`
    INSERT INTO attendance (employee_id, date, check_in, check_out, status, working_hours, overtime_hours, units_count, notes, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(employee_id, date, check_in || null, check_out || null, finalStatus, metrics.workingHours, metrics.overtimeHours, units, notes || '', req.user.id);

  res.status(201).json(db.prepare('SELECT * FROM attendance WHERE id = ?').get(result.lastInsertRowid));
});

app.get('/api/attendance/audit/:id', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const logs = db.prepare('SELECT * FROM attendance_audit_logs WHERE attendance_id = ? ORDER BY created_at DESC').all(req.params.id);
  res.json(logs);
});

// ==================== LEAVES ====================
app.get('/api/leaves', requireAuth, (req, res) => {
  const { status = '' } = req.query;
  let query = `
    SELECT l.*, e.full_name, e.employee_code, d.name as department_name
    FROM leaves l
    JOIN employees e ON l.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE 1=1
  `;
  const params = [];
  if (req.user.role === 'employee') {
    query += ' AND l.employee_id = ?';
    params.push(req.user.employee_id);
  }
  if (status) {
    query += ' AND l.status = ?';
    params.push(status);
  }
  query += ' ORDER BY l.created_at DESC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/leaves', requireAuth, (req, res) => {
  const empId = req.user.role === 'employee' ? req.user.employee_id : (req.body.employee_id || req.user.employee_id);
  const { leave_type, start_date, end_date, reason } = req.body;
  if (!empId || !leave_type || !start_date || !end_date || !reason) {
    return res.status(400).json({ error: 'All leave fields are required' });
  }

  const s = new Date(start_date);
  const e = new Date(end_date);
  const days = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1);

  const result = db.prepare(`
    INSERT INTO leaves (employee_id, leave_type, start_date, end_date, days_count, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(empId, leave_type, start_date, end_date, days, reason);

  res.status(201).json(db.prepare('SELECT * FROM leaves WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/leaves/:id', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { status, review_notes } = req.body;
  if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid leave status' });
  }
  db.prepare(`
    UPDATE leaves SET status = ?, reviewed_by = ?, review_notes = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, req.user.id, review_notes || '', req.params.id);
  res.json(db.prepare('SELECT * FROM leaves WHERE id = ?').get(req.params.id));
});

// ==================== USERS (SUPER ADMIN) ====================
app.get('/api/users', requireAuth, requireRole('super_admin'), (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.employee_id, u.is_active, u.created_at, e.employee_code
    FROM users u
    LEFT JOIN employees e ON u.employee_id = e.id
    ORDER BY u.id ASC
  `).all();
  res.json(users);
});

app.post('/api/users', requireAuth, requireRole('super_admin'), (req, res) => {
  const { name, email, password, role, employee_id } = req.body;
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'Name, email, password, and role are required' });
  }
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (name, email, password_hash, role, employee_id) VALUES (?, ?, ?, ?, ?)')
      .run(name, email.toLowerCase(), hash, role, employee_id || null);
    res.status(201).json(db.prepare('SELECT id, name, email, role, employee_id, is_active FROM users WHERE id = ?').get(result.lastInsertRowid));
  } catch {
    res.status(400).json({ error: 'Email already exists' });
  }
});

app.put('/api/users/:id', requireAuth, requireRole('super_admin'), (req, res) => {
  const { role, is_active } = req.body;
  db.prepare('UPDATE users SET role = COALESCE(?, role), is_active = COALESCE(?, is_active) WHERE id = ?')
    .run(role ?? null, is_active ?? null, req.params.id);
  res.json(db.prepare('SELECT id, name, email, role, employee_id, is_active FROM users WHERE id = ?').get(req.params.id));
});

app.delete('/api/users/:id', requireAuth, requireRole('super_admin'), (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ==================== SETTINGS ====================
app.get('/api/settings', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM settings WHERE id = 1').get());
});

app.put('/api/settings', requireAuth, requireRole('super_admin'), (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE settings SET
      company_name = ?, company_email = ?, company_phone = ?, company_address = ?,
      working_days = ?, office_start_time = ?, office_end_time = ?,
      late_grace_minutes = ?, half_day_hours = ?, overtime_threshold_hours = ?, auto_mark_absent = ?,
      ntfy_topic = ?, notification_enabled = ?
    WHERE id = 1
  `).run(
    b.company_name, b.company_email, b.company_phone, b.company_address,
    b.working_days, b.office_start_time, b.office_end_time,
    Number(b.late_grace_minutes), Number(b.half_day_hours), Number(b.overtime_threshold_hours),
    b.auto_mark_absent ? 1 : 0, b.ntfy_topic || 'attendpro-office-alerts', b.notification_enabled ? 1 : 0
  );
  res.json(db.prepare('SELECT * FROM settings WHERE id = 1').get());
});

// ==================== REPORTS ====================
app.get('/api/reports', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { start_date, end_date, department_id, employee_id } = req.query;
  let query = `
    SELECT a.*, e.full_name, e.employee_code, e.designation, d.name as department_name
    FROM attendance a
    JOIN employees e ON a.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE 1=1
  `;
  const params = [];
  if (start_date) { query += ' AND a.date >= ?'; params.push(start_date); }
  if (end_date) { query += ' AND a.date <= ?'; params.push(end_date); }
  if (department_id) { query += ' AND e.department_id = ?'; params.push(department_id); }
  if (employee_id) { query += ' AND a.employee_id = ?'; params.push(employee_id); }
  query += ' ORDER BY a.date DESC, e.full_name ASC';

  const records = db.prepare(query).all(...params);
  res.json(records);
});

// ==================== PAYOUTS & SALARY ====================
app.get('/api/payouts', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const month = req.query.month || todayStr().slice(0, 7);
  const employees = db.prepare(`
    SELECT e.*, d.name as department_name
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE e.status = 'Active' AND e.salary_rate > 0
    ORDER BY e.payout_day ASC, e.id ASC
  `).all();

  const payouts = employees.map((emp) => {
    const att = db.prepare(`
      SELECT
        SUM(CASE WHEN status IN ('Present', 'Late', 'Half Day') THEN 1 ELSE 0 END) as days_present,
        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as days_absent,
        COALESCE(SUM(CASE WHEN status IN ('Present', 'Late', 'Half Day') THEN units_count ELSE 0 END), 0) as total_units
      FROM attendance
      WHERE employee_id = ? AND date LIKE ?
    `).get(emp.id, `${month}%`);

    const daysPresent = att.days_present || 0;
    const daysAbsent = att.days_absent || 0;
    const totalUnits = att.total_units || 0;

    let cutAmount = 0;
    let earned = 0;
    if (emp.salary_type === 'monthly') {
      const perDay = Math.round(emp.salary_rate / 26);
      cutAmount = daysAbsent * perDay;
      earned = Math.max(0, emp.salary_rate - cutAmount);
    } else if (emp.salary_type === 'per_wash') {
      cutAmount = daysAbsent * emp.salary_rate;
      earned = totalUnits * emp.salary_rate;
    } else {
      cutAmount = 0;
      earned = totalUnits * emp.salary_rate;
    }

    return {
      employee_id: emp.id,
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      designation: emp.designation,
      department_name: emp.department_name,
      salary_type: emp.salary_type,
      salary_rate: emp.salary_rate,
      payout_day: emp.payout_day,
      work_days: emp.work_days,
      days_present: daysPresent,
      days_absent: daysAbsent,
      total_units: totalUnits,
      cut_amount: cutAmount,
      earned_amount: earned,
      month,
    };
  });

  res.json(payouts);
});

// ==================== OFFICE EXPENSES & 10% FEE INCENTIVE ====================
app.get('/api/finance', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const month = req.query.month || todayStr().slice(0, 7);
  const transactions = db.prepare(`
    SELECT * FROM office_transactions
    WHERE date LIKE ?
    ORDER BY date DESC, id DESC
  `).all(`${month}%`);

  const totalFeeCollected = transactions
    .filter((t) => t.type === 'fee_collected')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const cashInHand = totalFeeCollected - totalExpenses;
  const incentive10Percent = Number((totalFeeCollected * 0.1).toFixed(2));

  res.json({
    month,
    summary: {
      totalFeeCollected,
      totalExpenses,
      cashInHand,
      incentive10Percent,
    },
    transactions,
  });
});

app.post('/api/finance', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  const { date, type, title, amount, notes } = req.body;
  if (!date || !type || !title || !amount) {
    return res.status(400).json({ error: 'Date, type, title, and amount are required' });
  }
  const result = db.prepare(`
    INSERT INTO office_transactions (date, type, title, amount, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(date, type, title, Number(amount), notes || '');

  res.status(201).json(db.prepare('SELECT * FROM office_transactions WHERE id = ?').get(result.lastInsertRowid));
});

app.delete('/api/finance/:id', requireAuth, requireRole('super_admin', 'admin'), (req, res) => {
  db.prepare('DELETE FROM office_transactions WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ==================== FREE PHONE NOTIFICATIONS (ntfy.sh) ====================
async function sendNtfy(topic, title, message) {
  if (!topic) throw new Error('ntfy.sh topic is not configured');
  const response = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
    method: 'POST',
    headers: {
      Title: title,
      Priority: 'high',
      Tags: 'bell,calendar',
    },
    body: message,
  });
  if (!response.ok) {
    throw new Error(`ntfy.sh returned ${response.status}`);
  }
}

app.post('/api/notifications/check-unmarked', requireAuth, requireRole('super_admin', 'admin'), async (req, res) => {
  const today = todayStr();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayDay = dayNames[new Date().getDay()];

  const activeStaff = db.prepare(`
    SELECT id, full_name, designation, work_days
    FROM employees
    WHERE status = 'Active' AND salary_rate > 0
  `).all();

  const unmarked = activeStaff.filter((emp) => {
    const scheduled = (emp.work_days || '').split(',').map((d) => d.trim());
    if (!scheduled.includes(todayDay)) return false;
    const rec = db.prepare('SELECT id FROM attendance WHERE employee_id = ? AND date = ?').get(emp.id, today);
    return !rec;
  });

  if (unmarked.length === 0) {
    return res.json({ sent: false, unmarked: [], message: 'All scheduled staff attendance is already marked for today!' });
  }

  const settings = db.prepare('SELECT ntfy_topic, notification_enabled FROM settings WHERE id = 1').get();
  const names = unmarked.map((u) => u.full_name).join(', ');
  const msg = `Attendance Reminder (${today}): Not marked yet for: ${names}. Please mark attendance in AttendPro.`;

  if (settings?.notification_enabled && settings?.ntfy_topic) {
    try {
      await sendNtfy(settings.ntfy_topic, 'AttendPro: Unmarked Attendance', msg);
      return res.json({ sent: true, unmarked, message: `Notification sent to phone (ntfy.sh/${settings.ntfy_topic}) for: ${names}` });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json({ sent: false, unmarked, message: `Unmarked staff: ${names} (Enable ntfy.sh in Settings to send phone alerts)` });
});

app.post('/api/notifications/test', requireAuth, requireRole('super_admin', 'admin'), async (req, res) => {
  const settings = db.prepare('SELECT ntfy_topic FROM settings WHERE id = 1').get();
  const topic = req.body.topic || settings?.ntfy_topic;
  try {
    await sendNtfy(topic, 'AttendPro Test Alert', 'Your free phone notifications are working! You will be alerted if Maid or Water Camper attendance is missed.');
    res.json({ success: true, message: `Test notification sent to ntfy.sh/${topic}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`AttendPro API server running on http://localhost:${PORT}`);
});
