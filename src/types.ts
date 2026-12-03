export type Role = 'super_admin' | 'admin' | 'employee';

export interface Department {
  id: number;
  name: string;
  code: string;
  description: string;
  manager_name: string;
  employee_count?: number;
}

export interface Employee {
  id: number;
  employee_code: string;
  full_name: string;
  email: string;
  phone: string;
  photo_url: string;
  department_id: number | null;
  department_name?: string;
  designation: string;
  joining_date: string;
  shift_start: string;
  shift_end: string;
  working_hours_per_day: number;
  salary_type?: 'monthly' | 'per_wash' | 'per_unit';
  salary_rate?: number;
  payout_day?: number;
  work_days?: string;
  status: 'Active' | 'Inactive';
  address?: string;
  emergency_contact?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  employee_id: number | null;
  employee_code?: string;
  is_active?: number;
  employee?: Employee | null;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Half Day' | 'Late' | 'On Leave';

export interface AttendanceRecord {
  id: number;
  employee_id: number;
  full_name?: string;
  employee_code?: string;
  designation?: string;
  department_name?: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: AttendanceStatus;
  working_hours: number;
  overtime_hours: number;
  units_count?: number;
  notes: string;
}

export interface LeaveRequest {
  id: number;
  employee_id: number;
  full_name?: string;
  employee_code?: string;
  department_name?: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  review_notes: string;
  created_at: string;
}

export interface Settings {
  company_name: string;
  company_email: string;
  company_phone: string;
  company_address: string;
  working_days: string;
  office_start_time: string;
  office_end_time: string;
  late_grace_minutes: number;
  half_day_hours: number;
  overtime_threshold_hours: number;
  auto_mark_absent: number;
  ntfy_topic?: string;
  notification_enabled?: number;
}

export interface PayoutSummary {
  employee_id: number;
  employee_code: string;
  full_name: string;
  designation: string;
  department_name: string;
  salary_type: 'monthly' | 'per_wash' | 'per_unit';
  salary_rate: number;
  payout_day: number;
  work_days: string;
  days_present: number;
  days_absent: number;
  total_units: number;
  cut_amount: number;
  earned_amount: number;
  month: string;
}
