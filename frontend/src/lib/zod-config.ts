import { z } from 'zod'

// Content-Security-Policy situs melarang eval (script-src 'self'). Tanpa ini Zod mencoba `Function('')` untuk
// mendeteksi mode JIT; percobaan itu diblokir CSP (aman, tapi memunculkan laporan pelanggaran CSP di konsol).
// Harus diimpor paling awal di entry, sebelum skema Zod lain dibuat.
z.config({ jitless: true })
