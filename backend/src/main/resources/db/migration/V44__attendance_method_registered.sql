-- Drilling berkuota: member mendaftar dari aplikasi (dicatat sebagai kehadiran dengan metode REGISTERED)
ALTER TABLE attendance DROP CONSTRAINT attendance_method_check;
ALTER TABLE attendance ADD CONSTRAINT attendance_method_check CHECK (method IN ('BUTTON', 'QR', 'MANUAL', 'CONTINUED', 'REGISTERED'));
