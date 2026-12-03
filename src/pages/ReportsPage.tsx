import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { api } from '../lib/api';
import { Badge } from '../components/Badge';
import type { AttendanceRecord, Department, Employee } from '../types';

export function ReportsPage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [deptId, setDeptId] = useState('');
  const [empId, setEmpId] = useState('');

  const load = async () => {
    const params = new URLSearchParams();
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    if (deptId) params.set('department_id', deptId);
    if (empId) params.set('employee_id', empId);

    const [rep, depts, emps] = await Promise.all([
      api<AttendanceRecord[]>(`/api/reports?${params.toString()}`),
      api<Department[]>('/api/departments'),
      api<Employee[]>('/api/employees'),
    ]);
    setRecords(rep);
    setDepartments(depts);
    setEmployees(emps);
  };

  useEffect(() => {
    load();
  }, [startDate, endDate, deptId, empId]);

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('AttendPro — Attendance Report', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()} | Records: ${records.length}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [['Date', 'Employee', 'Department', 'In', 'Out', 'Hours', 'OT', 'Status']],
      body: records.map((r) => [
        r.date,
        r.full_name || '',
        r.department_name || '',
        r.check_in || '—',
        r.check_out || '—',
        `${r.working_hours || 0}h`,
        `${r.overtime_hours || 0}h`,
        r.status,
      ]),
    });
    doc.save('attendance-report.pdf');
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      records.map((r) => ({
        Date: r.date,
        Employee: r.full_name,
        Code: r.employee_code,
        Department: r.department_name,
        CheckIn: r.check_in || '',
        CheckOut: r.check_out || '',
        WorkingHours: r.working_hours || 0,
        OvertimeHours: r.overtime_hours || 0,
        Status: r.status,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, 'attendance-report.xlsx');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reports & Analytics</h1>
          <p className="text-sm text-slate-500">Filter attendance data and export to PDF or Excel</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportPDF} className="btn-secondary">
            <Download className="w-4 h-4" />
            Export PDF
          </button>
          <button onClick={exportExcel} className="btn-primary">
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" placeholder="Start date" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" placeholder="End date" />
        <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="input">
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={empId} onChange={(e) => setEmpId(e.target.value)} className="input">
          <option value="">All Employees</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Check In</th>
                <th className="px-5 py-3">Check Out</th>
                <th className="px-5 py-3">Hours</th>
                <th className="px-5 py-3">Overtime</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.slice(0, 50).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium">{r.date}</td>
                  <td className="px-5 py-3">{r.full_name}</td>
                  <td className="px-5 py-3 text-slate-600">{r.department_name}</td>
                  <td className="px-5 py-3">{r.check_in || '—'}</td>
                  <td className="px-5 py-3">{r.check_out || '—'}</td>
                  <td className="px-5 py-3">{r.working_hours || 0}h</td>
                  <td className="px-5 py-3">{r.overtime_hours || 0}h</td>
                  <td className="px-5 py-3"><Badge label={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
