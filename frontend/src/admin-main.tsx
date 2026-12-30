import './lib/zod-config.ts'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
import { AdminEntry } from './admin/AdminEntry.tsx'

/**
 * Entry panel admin (admin.pbpandawakbu.com). Terpisah dari aplikasi member: tidak memasang service worker / PWA,
 * dan disajikan oleh container frontend-admin sendiri. Rute tetap berawalan /admin agar tautan lama tetap berlaku.
 */
const router = createBrowserRouter([
  { path: '/admin/*', element: <AdminEntry /> },
  { path: '*', element: <Navigate to="/admin" replace /> },
])

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
