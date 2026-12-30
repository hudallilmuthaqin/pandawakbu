-- Akun pengurus untuk panel admin (terpisah dari akun member).
-- Admin pertama dibuat otomatis saat aplikasi start (lihat AdminBootstrap & app.admin.*).
CREATE TABLE admin_user (
    id             BIGSERIAL PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL UNIQUE,
    full_name      VARCHAR(100) NOT NULL,
    password_hash  VARCHAR(100) NOT NULL,
    last_login_at  TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
