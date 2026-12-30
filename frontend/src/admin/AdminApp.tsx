import { Navigate, useRoutes, type RouteObject } from 'react-router'
import { AdminGuestOnly, AdminLayout } from './AdminLayout.tsx'
import { AccountPage } from './pages/AccountPage.tsx'
import { AuditMemberPage, AuditMembersPage } from './pages/AuditPages.tsx'
import { ConfigAdminPage } from './pages/ConfigAdminPage.tsx'
import { AdminLoginPage } from './pages/AdminLoginPage.tsx'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { MemberDetailPage as AdminMemberDetailPage } from './pages/MemberDetailPage.tsx'
import { AttendanceAdminPage } from './pages/attendance/AttendanceAdminPage.tsx'
import {
  AttendanceManualPage,
  AttendanceMemberRecapPage,
  AttendanceSessionDetailPage,
  AttendanceSessionFormPage,
} from './pages/attendance/AttendanceSessionPages.tsx'
import { TrainingMatchFormPage, TrainingMatchResultPage } from './pages/attendance/TrainingMatchPages.tsx'
import { MatchesAdminPage, MatchFormPage } from './pages/MatchesAdminPage.tsx'
import { EventFormPage } from './pages/EventFormPage.tsx'
import { EventsPage } from './pages/EventsPage.tsx'
import { MembersPage } from './pages/MembersPage.tsx'
import { NewsFormPage as AdminNewsFormPage, NewsListPage as AdminNewsListPage } from './pages/NewsPages.tsx'
import { OrganizationAdminPage } from './pages/OrganizationAdminPage.tsx'
import { SponsorsAdminPage } from './pages/SponsorsAdminPage.tsx'
import { TermsAdminPage } from './pages/TermsAdminPage.tsx'

/** Rute panel admin, relatif terhadap /admin/* (dimuat terpisah dari aplikasi member). */
const routes: RouteObject[] = [
  {
    path: 'login',
    element: <AdminGuestOnly />,
    children: [{ index: true, element: <AdminLoginPage /> }],
  },
  {
    element: <AdminLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'member', element: <MembersPage /> },
      { path: 'member/:id', element: <AdminMemberDetailPage /> },
      { path: 'event', element: <EventsPage /> },
      { path: 'event/:id', element: <EventFormPage /> },
      { path: 'event/:id/jadwal', element: <MatchesAdminPage /> },
      { path: 'event/:id/jadwal/:matchId', element: <MatchFormPage /> },
      { path: 'absensi', element: <AttendanceAdminPage /> },
      { path: 'absensi/baru', element: <AttendanceSessionFormPage /> },
      { path: 'absensi/rekap/:memberId', element: <AttendanceMemberRecapPage /> },
      { path: 'absensi/:id', element: <AttendanceSessionDetailPage /> },
      { path: 'absensi/:id/ubah', element: <AttendanceSessionFormPage /> },
      { path: 'absensi/:id/manual', element: <AttendanceManualPage /> },
      { path: 'absensi/:id/match/baru', element: <TrainingMatchFormPage /> },
      { path: 'absensi/:id/match/:matchId/ubah', element: <TrainingMatchFormPage /> },
      { path: 'absensi/:id/match/:matchId/selesai', element: <TrainingMatchResultPage /> },
      { path: 'informasi', element: <AdminNewsListPage /> },
      { path: 'informasi/:id', element: <AdminNewsFormPage /> },
      { path: 'struktur', element: <OrganizationAdminPage /> },
      { path: 'sponsor', element: <SponsorsAdminPage /> },
      { path: 'syarat-ketentuan', element: <TermsAdminPage /> },
      { path: 'konfigurasi', element: <ConfigAdminPage /> },
      { path: 'akun', element: <AccountPage /> },
      { path: 'audit', element: <AuditMembersPage /> },
      { path: 'audit/:memberId', element: <AuditMemberPage /> },
      { path: '*', element: <Navigate to="/admin" replace /> },
    ],
  },
]

export default function AdminApp() {
  return useRoutes(routes)
}
