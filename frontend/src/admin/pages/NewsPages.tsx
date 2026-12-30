import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ChevronRight, ImageOff, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { STATUS_BADGE } from '../../components/home/newsStatus.ts'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { ApiError } from '../../lib/api.ts'
import { formatInstant, formatPeriod } from '../../lib/format.ts'
import { useAdminNews, useAdminNewsList, useDeleteNews, useSaveNews, type AdminNews, type NewsInput } from '../api.ts'
import { ImageInput } from '../components/ImageInput.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, EmptyState, Field, PageHeader, Pagination, SearchBox } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'

/** /admin/informasi: daftar informasi. */
export function NewsListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const news = useAdminNewsList(q, page)
  const rows = news.data?.content ?? []

  return (
    <>
      <PageHeader
        title="Informasi"
        description="Informasi Terbaru yang tampil di beranda member. Status On-Going / Coming Soon dihitung dari periodenya."
        actions={
          <Btn icon={<Plus className="size-4" />} onClick={() => navigate('/admin/informasi/baru')}>
            Tambah Informasi
          </Btn>
        }
      />
      <div className="mb-4">
        <SearchBox value={search} onChange={setSearch} placeholder="Cari judul informasi..." />
      </div>

      {news.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : rows.length === 0 ? (
        <EmptyState>{q ? 'Tidak ada informasi yang cocok.' : 'Belum ada informasi.'}</EmptyState>
      ) : (
        <ul className={`space-y-3 ${news.isPlaceholderData ? 'opacity-60' : ''}`}>
          {rows.map((n) => (
            <li key={n.id}>
              <Link
                to={`/admin/informasi/${n.id}`}
                className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.06)] transition hover:-translate-y-0.5"
              >
                <div className="flex aspect-[3/2] w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cream-dark">
                  {n.imageUrl ? <img src={n.imageUrl} alt="" className="size-full object-cover" /> : <ImageOff className="size-5 text-ink/30" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-bold text-ink">{n.title}</p>
                  <p className="mt-0.5 text-xs text-ink/60">
                    {formatPeriod(n.startDate, n.endDate)} · dipublikasikan {formatInstant(n.publishedAt)}
                  </p>
                  <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE[n.status].className}`}>
                    {STATUS_BADGE[n.status].label}
                  </span>
                </div>
                <ChevronRight className="size-4 shrink-0 text-ink/40" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={news.data?.page.totalPages ?? 0} onChange={setPage} />
    </>
  )
}

const schema = z
  .object({
    title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'),
    summary: z.string().max(500, 'Ringkasan maksimal 500 karakter'),
    content: z.string(),
    startDate: z.string().min(1, 'Tanggal mulai wajib diisi'),
    endDate: z.string(),
    removeImage: z.boolean(),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    path: ['endDate'],
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai',
  })

/** /admin/informasi/baru dan /admin/informasi/:id. */
export function NewsFormPage() {
  const param = useParams().id
  const id = param && param !== 'baru' ? Number(param) : null
  const news = useAdminNews(id)

  if (id !== null && news.isError) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">
        {news.error instanceof ApiError && news.error.status === 404 ? 'Informasi tidak ditemukan.' : 'Gagal memuat informasi.'}{' '}
        <Link to="/admin/informasi" className="font-semibold text-gold-700">Kembali</Link>
      </p>
    )
  }
  if (id !== null && !news.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  return <NewsEditor key={id ?? 'baru'} news={news.data ?? null} />
}

function NewsEditor({ news }: { news: AdminNews | null }) {
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveNews(news?.id ?? null)
  const deleteNews = useDeleteNews()
  const [image, setImage] = useState<Blob | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const closeDelete = useCallback(() => setDeleteOpen(false), [])

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<NewsInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: news?.title ?? '',
      summary: news?.summary ?? '',
      content: news?.content ?? '',
      startDate: news?.startDate ?? '',
      endDate: news?.endDate ?? '',
      removeImage: false,
    },
  })
  const removeImage = useWatch({ control, name: 'removeImage' })

  const onSubmit = handleSubmit((values) =>
    save.mutate(
      { data: values, image },
      {
        onSuccess: (saved) => {
          setImage(null)
          reset({ ...values, removeImage: false })
          if (news) {
            toast('Informasi disimpan')
          } else {
            // Informasi baru: kembali ke daftar informasi
            toast(`Informasi "${saved.title}" dibuat`)
            navigate('/admin/informasi')
          }
        },
        onError: (e) => {
          if (e instanceof ApiError) {
            Object.entries(e.fieldErrors).forEach(([f, m]) => setError(f as keyof NewsInput, { message: m }))
          }
          toast(errorMessage(e), 'error')
        },
      },
    ),
  )

  return (
    <>
      <Link to="/admin/informasi" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Daftar informasi
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold text-ink">{news ? 'Ubah Informasi' : 'Tambah Informasi'}</h1>

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="space-y-4 p-5">
          <Field label="Judul" error={errors.title?.message}>
            <input {...register('title')} aria-invalid={!!errors.title} className={adminInput} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Berlaku mulai" error={errors.startDate?.message}>
              <input type="date" {...register('startDate')} aria-invalid={!!errors.startDate} className={adminInput} />
            </Field>
            <Field label="Berlaku sampai (opsional)" error={errors.endDate?.message} hint="Kosongkan: berlaku terus (On-Going) sejak tanggal mulai">
              <input type="date" {...register('endDate')} aria-invalid={!!errors.endDate} className={adminInput} />
            </Field>
          </div>
          <Field label="Ringkasan" error={errors.summary?.message} hint="Tampil di daftar Informasi Terbaru (1–2 kalimat)">
            <textarea {...register('summary')} rows={2} className={`${adminInput} h-auto py-3`} />
          </Field>
          <Field label="Isi Lengkap" error={errors.content?.message} hint="Tampil di halaman detail informasi">
            <textarea {...register('content')} rows={8} className={`${adminInput} h-auto py-3`} />
          </Field>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <p className="mb-2 text-sm font-semibold text-ink">Gambar</p>
            <ImageInput
              currentUrl={news?.imageUrl ?? null}
              value={image}
              removed={removeImage}
              aspect="aspect-[3/2]"
              onChange={(b) => {
                setImage(b)
                setValue('removeImage', false, { shouldDirty: true })
              }}
              onRemove={() => {
                setImage(null)
                setValue('removeImage', true, { shouldDirty: true })
              }}
            />
          </Card>
          <div className="flex flex-col gap-2">
            <Btn type="submit" loading={save.isPending} disabled={!!news && !isDirty && !image}>
              {news ? 'Simpan Perubahan' : 'Publikasikan'}
            </Btn>
            {news ? (
              <Btn variant="ghost" icon={<Trash2 className="size-4" />} className="text-red-600 hover:bg-red-50" onClick={() => setDeleteOpen(true)}>
                Hapus Informasi
              </Btn>
            ) : null}
          </div>
        </div>
      </form>

      {news ? (
        <ConfirmDialog
          open={deleteOpen}
          danger
          title="Hapus Informasi?"
          confirmLabel="Ya, Hapus"
          cancelLabel="Batal"
          loading={deleteNews.isPending}
          error={deleteNews.error ? errorMessage(deleteNews.error) : null}
          onClose={closeDelete}
          onConfirm={() =>
            deleteNews.mutate(news.id, {
              onSuccess: () => {
                toast('Informasi dihapus')
                navigate('/admin/informasi', { replace: true })
              },
            })
          }
        >
          <p>
            <b className="text-ink">{news.title}</b> akan dihapus permanen.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}
