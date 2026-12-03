import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { EmployeeDashboard } from './pages/EmployeeDashboard';
import { EmployeesPage } from './pages/EmployeesPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { AttendancePage } from './pages/AttendancePage';
import { AttendanceHistoryPage } from './pages/AttendanceHistoryPage';
import { LeavesPage } from './pages/LeavesPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { PayoutsPage } from './pages/PayoutsPage';
import { FinancePage } from './pages/FinancePage';

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'employee' ? '/employee-dashboard' : '/admin'} replace />;
  }
  return <>{children}</>;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'employee' ? '/employee-dashboard' : '/attendance'} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeRedirect />} />
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/admin" element={<ProtectedRoute roles={['super_admin', 'admin']}><AdminDashboard /></ProtectedRoute>} />
              <Route path="/employee-dashboard" element={<ProtectedRoute roles={['employee']}><EmployeeDashboard /></ProtectedRoute>} />
              <Route path="/employees" element={<ProtectedRoute roles={['super_admin', 'admin']}><EmployeesPage /></ProtectedRoute>} />
              <Route path="/departments" element={<ProtectedRoute roles={['super_admin', 'admin']}><DepartmentsPage /></ProtectedRoute>} />
              <Route path="/attendance" element={<ProtectedRoute roles={['super_admin', 'admin']}><AttendancePage /></ProtectedRoute>} />
              <Route path="/payouts" element={<ProtectedRoute roles={['super_admin', 'admin']}><PayoutsPage /></ProtectedRoute>} />
              <Route path="/finance" element={<ProtectedRoute roles={['super_admin', 'admin']}><FinancePage /></ProtectedRoute>} />
              <Route path="/attendance-history" element={<AttendanceHistoryPage />} />
              <Route path="/leaves" element={<LeavesPage />} />
              <Route path="/reports" element={<ProtectedRoute roles={['super_admin', 'admin']}><ReportsPage /></ProtectedRoute>} />
              <Route path="/users" element={<ProtectedRoute roles={['super_admin']}><UsersPage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute roles={['super_admin']}><SettingsPage /></ProtectedRoute>} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
