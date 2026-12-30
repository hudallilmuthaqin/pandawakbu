CREATE TABLE member (
    id             BIGSERIAL PRIMARY KEY,
    member_number  VARCHAR(20) UNIQUE,
    full_name      VARCHAR(100) NOT NULL,
    address        TEXT         NOT NULL,
    phone          VARCHAR(20)  NOT NULL,
    birth_date     DATE         NOT NULL,
    email          VARCHAR(150) NOT NULL UNIQUE,
    origin_region  VARCHAR(100),
    photo_url      VARCHAR(500),
    category       VARCHAR(20)  NOT NULL DEFAULT 'ATLET',
    status         VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    valid_until    DATE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT member_category_check CHECK (category IN ('ATLET', 'PELATIH', 'PENGURUS')),
    CONSTRAINT member_status_check CHECK (status IN ('PENDING', 'ACTIVE', 'INACTIVE'))
);

CREATE INDEX member_status_category_idx ON member (status, category);
CREATE INDEX member_full_name_idx ON member (lower(full_name));
