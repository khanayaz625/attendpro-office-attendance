import bcrypt from 'bcryptjs';
import db, { initSchema } from './db.js';

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

export function seedDatabase() {
  initSchema();

  const empCount = db.prepare('SELECT COUNT(*) as count FROM employees').get().count;
  if (empCount > 0) return;

  // 1. Settings
  db.prepare(`
    INSERT OR IGNORE INTO settings (id, company_name, company_email, company_phone, company_address, working_days, office_start_time, office_end_time, late_grace_minutes, half_day_hours, overtime_threshold_hours, auto_mark_absent, ntfy_topic, notification_enabled)
    VALUES (1, 'Office Facility & Staff Management', 'manager@attendpro.io', '+91 98765 43210', 'Main Office', 'Mon,Tue,Wed,Thu,Fri,Sat', '09:00', '18:00', 15, 4.0, 9.0, 1, 'attendpro-office-alerts', 1)
  `).run();

  // 2. Departments
  const insertDept = db.prepare('INSERT OR IGNORE INTO departments (name, code, description, manager_name) VALUES (?, ?, ?, ?)');
  insertDept.run('Office Management', 'MGT', 'Attendance & facility supervision', 'Attendance Manager');
  insertDept.run('Housekeeping & Cleaning', 'CLN', 'Office cleaning and bathroom cleaning staff', 'Attendance Manager');
  insertDept.run('Utilities & Pantry', 'UTL', 'Daily water camper supply', 'Attendance Manager');

  // 3. Staff: Attendance Manager, Office Cleaning Maid, Bathroom Cleaning Maid, Water Camper
  const insertEmp = db.prepare(`
    INSERT INTO employees (employee_code, full_name, email, phone, department_id, designation, joining_date, shift_start, shift_end, working_hours_per_day, salary_type, salary_rate, payout_day, work_days, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
  `);

  insertEmp.run('EMP-001', 'Attendance Manager', 'manager@attendpro.io', '+91 98765 43210', 1, 'Attendance & Facility Manager', '2026-01-01', '09:00', '18:00', 9.0, 'monthly', 0, 1, 'Mon,Tue,Wed,Thu,Fri,Sat');
  insertEmp.run('EMP-002', 'Office Cleaning Maid', 'office.maid@attendpro.io', '+91 98765 43211', 2, 'Office Cleaning Maid', '2026-01-01', '08:30', '10:30', 2.0, 'monthly', 1800, 1, 'Mon,Tue,Wed,Thu,Fri,Sat');
  insertEmp.run('EMP-003', 'Bathroom Cleaning Maid', 'bathroom.maid@attendpro.io', '+91 98765 43212', 2, 'Bathroom Cleaning Maid', '2026-01-01', '09:00', '10:30', 1.5, 'per_wash', 100, 14, 'Mon,Thu');
  insertEmp.run('EMP-004', 'Water Camper Supplier', 'water.camper@attendpro.io', '+91 98765 43213', 3, 'Water Camper Delivery', '2026-01-01', '09:00', '09:30', 0.5, 'per_unit', 25, 1, 'Mon,Tue,Wed,Thu,Fri,Sat');

  // 4. Manager Users
  const passwordHash = bcrypt.hashSync('Password123!', 10);
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role, employee_id, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  insertUser.run('Attendance Manager', 'superadmin@attendpro.io', passwordHash, 'super_admin', 1);
  insertUser.run('Facility Supervisor', 'admin@attendpro.io', passwordHash, 'admin', 1);

  // 5. Past 7 days attendance (excluding today so you can mark today & test alerts)
  const insertAtt = db.prepare(`
    INSERT INTO attendance (employee_id, date, check_in, check_out, status, working_hours, overtime_hours, units_count, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const today = new Date();
  for (let offset = 7; offset >= 1; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const day = d.getDay();
    if (day === 0) continue;

    const dateStr = formatDate(d);
    insertAtt.run(2, dateStr, '08:30', '10:30', 'Present', 2.0, 0, 1, 'Daily office cleaning completed');
    if (day === 1 || day === 4) {
      insertAtt.run(3, dateStr, '09:00', '10:30', 'Present', 1.5, 0, 1, 'Bathroom wash completed (₹100)');
    }
    insertAtt.run(4, dateStr, '09:10', '09:20', 'Present', 0.2, 0, 2, '2 Water Campers delivered (₹50)');
  }
}
