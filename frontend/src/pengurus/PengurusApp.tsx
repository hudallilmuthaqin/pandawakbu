import { Navigate, useRoutes, type RouteObject } from 'react-router'
import { AttendanceScopeContext, PENGURUS_SCOPE } from '../admin/attendanceScope.ts'
import { ToastProvider } from '../admin/components/Toast.tsx'
import { AttendanceManualPage } from '../admin/pages/attendance/AttendanceSessionPages.tsx'
import { TrainingMatchFormPage, TrainingMatchResultPage } from '../admin/pages/attendance/TrainingMatchPages.tsx'
import { useMe } from '../lib/auth.ts'
import { PengurusCreatePage, PengurusHomePage, PengurusSessionPage, PengurusSubPage } from './PengurusPages.tsx'

/** Rute menu "Match" pengurus, relatif terhadap /match/*. Halaman buat/selesaikan match memakai tampilan panel admin. */
const routes: RouteObject[] = [
  { index: true, element: <PengurusHomePage /> },
  { path: 'baru', element: <PengurusCreatePage /> },
  { path: ':id', element: <PengurusSessionPage /> },
  { path: ':id/manual', element: <PengurusSubPage title="Tandai hadir manual"><AttendanceManualPage /></PengurusSubPage> },
  { path: ':id/match/baru', element: <PengurusSubPage title="Buat match"><TrainingMatchFormPage /></PengurusSubPage> },
  { path: ':id/match/:matchId/ubah', element: <PengurusSubPage title="Ubah match"><TrainingMatchFormPage /></PengurusSubPage> },
  { path: ':id/match/:matchId/selesai', element: <PengurusSubPage title="Hasil match"><TrainingMatchResultPage /></PengurusSubPage> },
  { path: '*', element: <Navigate to="/match" replace /> },
]

export function PengurusApp() {
  const me = useMe().data
  const element = useRoutes(routes)
  // Menu ini khusus pengurus; backend juga menolak member lain (403)
  if (me && me.category !== 'PENGURUS') return <Navigate to="/" replace />
  return (
    <AttendanceScopeContext.Provider value={PENGURUS_SCOPE}>
      <ToastProvider bottomClass="bottom-[calc(5.5rem+env(safe-area-inset-bottom))]">{element}</ToastProvider>
    </AttendanceScopeContext.Provider>
  )
}
