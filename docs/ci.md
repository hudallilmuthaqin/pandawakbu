# CI & gerbang test (PP-13)

Workflow: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Berjalan otomatis pada **setiap Pull Request**
dan **setiap push ke `main`**.

| Job | Isi |
|-----|-----|
| `backend` | `./mvnw verify` = kompilasi + **seluruh** test backend, memakai PostgreSQL 17 (service container `postgres:17-alpine`, sama dengan production) di `localhost:5433`, profil test seperti di laptop. |
| `frontend` | `npm ci`, `npm run lint` (oxlint), `npm run build` (tsc + Vite). Satu build menghasilkan aplikasi member (`index.html`) dan panel admin (`admin.html`); keduanya diperiksa ada. |

## Mengapa `backend/Dockerfile` tetap memakai `-DskipTests`

Keputusan: **dipertahankan**, dan CI menjadi gerbang test penggantinya.

1. Test integrasi butuh PostgreSQL sungguhan; database tidak tersedia di dalam `docker build`.
2. Image dibangun di VPS 2 GB (PP-02). Menjalankan seluruh test di sana memperlambat deploy dan berebut RAM dengan
   aplikasi yang sedang melayani member.
3. Test yang sama sudah dijalankan CI untuk commit yang sama; menjalankannya lagi di server tidak menambah jaminan.

Konsekuensi yang **wajib** dipegang:

- PR hanya di-merge bila semua job CI hijau (disarankan: aktifkan *branch protection* `main` → *Require status checks*
  `Backend (build + seluruh test)` dan `Frontend (lint + build member & admin)`).
- Yang di-deploy hanya commit dari `main` yang CI-nya hijau. Commit di luar `main` / tanpa CI jangan di-deploy.

## Menjalankan test yang sama di laptop

```bash
docker compose up -d postgres          # PostgreSQL 17 di localhost:5433 (password dari .env)
cd backend && ./mvnw verify            # seluruh test backend
cd ../frontend && npm ci && npm run lint && npm run build
```
