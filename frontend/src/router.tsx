import { createBrowserRouter, Navigate } from 'react-router'
import { AdminRedirect } from './admin/AdminRedirect.tsx'
import { AppLayout } from './components/AppLayout.tsx'
import { GuestOnly, RequireActive, RequireAuth, RootLayout } from './components/RootLayout.tsx'
import { AttendancePage } from './pages/AttendancePage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { LainnyaPage } from './pages/LainnyaPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { MemberListPage } from './pages/MemberListPage.tsx'

// Halaman yang jarang dibuka dimuat saat dibutuhkan (lazy) agar aplikasi pertama kali terbuka lebih cepat.
// Home, Login, dan tab bottom nav (Member, Absensi, Lainnya) tetap di bundle utama supaya pindah tab instan.
export const router = createBrowserRouter([
  // ===== Panel admin: pindah ke subdomain admin.<domain> (container frontend-admin) =====
  {
    path: '/admin/*',
    element: <AdminRedirect />,
  },
  // ===== Aplikasi member =====
  {
    element: <RootLayout />,
    children: [
      // Halaman sambutan: bisa dibuka tanpa login (story sekali sehari, lalu jelajah event/informasi/latihan)
      { path: '/sambutan', lazy: () => import('./pages/StoryPage.tsx').then((m) => ({ Component: m.StoryPage })) },
      { path: '/jelajah', lazy: () => import('./pages/ExplorePage.tsx').then((m) => ({ Component: m.ExplorePage })) },
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', lazy: () => import('./pages/RegisterPage.tsx').then((m) => ({ Component: m.RegisterPage })) },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', element: <HomePage /> },
              {
                element: <RequireActive title="Member" />,
                children: [
                  { path: '/member', element: <MemberListPage /> },
                  { path: '/member/:id', lazy: () => import('./pages/MemberDetailPage.tsx').then((m) => ({ Component: m.MemberDetailPage })) },
                ],
              },
              { path: '/event', lazy: () => import('./pages/EventListPage.tsx').then((m) => ({ Component: m.EventListPage })) },
              { path: '/event/:id', lazy: () => import('./pages/EventDetailPage.tsx').then((m) => ({ Component: m.EventDetailPage })) },
              {
                element: <RequireActive title="Pendaftaran Event" />,
                children: [{ path: '/event/:id/daftar', lazy: () => import('./pages/EventRegisterPage.tsx').then((m) => ({ Component: m.EventRegisterPage })) }],
              },
              {
                element: <RequireActive title="Absensi" />,
                children: [
                  { path: '/absensi', element: <AttendancePage /> },
                  { path: '/absensi/match', lazy: () => import('./pages/MatchHistoryPage.tsx').then((m) => ({ Component: m.MatchHistoryPage })) },
                  { path: '/absensi/riwayat', lazy: () => import('./pages/AttendanceHistoryPage.tsx').then((m) => ({ Component: m.AttendanceHistoryPage })) },
                ],
              },
              {
                // Menu "Match" khusus pengurus: kelola sesi & match hari ini (memakai tampilan panel admin)
                element: <RequireActive title="Latihan" />,
                children: [{ path: '/match/*', lazy: () => import('./pengurus/PengurusApp.tsx').then((m) => ({ Component: m.PengurusApp })) }],
              },
              {
                element: <RequireActive title="Jadwal Pertandingan" />,
                children: [
                  { path: '/event/:id/jadwal', lazy: () => import('./pages/MatchSchedulePage.tsx').then((m) => ({ Component: m.MatchSchedulePage })) },
                  { path: '/event/:id/jadwal/:matchId', lazy: () => import('./pages/MatchDetailPage.tsx').then((m) => ({ Component: m.MatchDetailPage })) },
                  { path: '/event/:id/jadwal/tanggal/:date', lazy: () => import('./pages/MatchDayPage.tsx').then((m) => ({ Component: m.MatchDayPage })) },
                  { path: '/event/:id/klasemen', lazy: () => import('./pages/StandingsPage.tsx').then((m) => ({ Component: m.StandingsPage })) },
                ],
              },
              { path: '/struktur-organisasi', lazy: () => import('./pages/OrganizationPage.tsx').then((m) => ({ Component: m.OrganizationPage })) },
              { path: '/informasi', lazy: () => import('./pages/NewsListPage.tsx').then((m) => ({ Component: m.NewsListPage })) },
              { path: '/informasi/:id', lazy: () => import('./pages/NewsDetailPage.tsx').then((m) => ({ Component: m.NewsDetailPage })) },
              { path: '/sponsor', lazy: () => import('./pages/SponsorPage.tsx').then((m) => ({ Component: m.SponsorPage })) },
              { path: '/lainnya', element: <LainnyaPage /> },
              { path: '/info', lazy: () => import('./pages/InfoPage.tsx').then((m) => ({ Component: m.InfoPage })) },
              { path: '/notifikasi', lazy: () => import('./pages/NotificationsPage.tsx').then((m) => ({ Component: m.NotificationsPage })) },
              { path: '/profil', lazy: () => import('./pages/ProfilePage.tsx').then((m) => ({ Component: m.ProfilePage })) },
              { path: '/profil/edit', lazy: () => import('./pages/EditProfilePage.tsx').then((m) => ({ Component: m.EditProfilePage })) },
              { path: '/profil/password', lazy: () => import('./pages/ChangePasswordPage.tsx').then((m) => ({ Component: m.ChangePasswordPage })) },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
