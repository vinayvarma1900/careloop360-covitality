
-- 1. Veterinarian profiles
CREATE TABLE veterinarians (
    vet_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    qualification VARCHAR(150) NOT NULL,
    specialization VARCHAR(150),
    experience_years INTEGER DEFAULT 0,
    license_number VARCHAR(100) UNIQUE,
    verification_status VARCHAR(20) DEFAULT 'PENDING',

    CONSTRAINT fk_vet_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT chk_vet_experience
        CHECK (experience_years >= 0),

    CONSTRAINT chk_vet_verification
        CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED'))
);


-- 2. Veterinary clinics
CREATE TABLE clinics (
    clinic_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clinic_name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    phone VARCHAR(15),
    opening_time TIME,
    closing_time TIME,
    verification_status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_clinic_verification
        CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED'))
);


-- 3. Connect veterinarians with clinics
CREATE TABLE clinic_veterinarians (
    clinic_vet_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clinic_id BIGINT NOT NULL,
    vet_id BIGINT NOT NULL,

    CONSTRAINT fk_cv_clinic
        FOREIGN KEY (clinic_id) REFERENCES clinics(clinic_id),

    CONSTRAINT fk_cv_vet
        FOREIGN KEY (vet_id) REFERENCES veterinarians(vet_id),

    CONSTRAINT uq_clinic_vet
        UNIQUE (clinic_id, vet_id)
);


-- 4. Diagnostic services offered by clinics
CREATE TABLE diagnostic_services (
    service_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clinic_id BIGINT NOT NULL,
    service_name VARCHAR(150) NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL DEFAULT 0,
    availability BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_diagnostic_clinic
        FOREIGN KEY (clinic_id) REFERENCES clinics(clinic_id),

    CONSTRAINT chk_diagnostic_price
        CHECK (price >= 0)
);


-- Indexes for faster searches
CREATE INDEX idx_veterinarians_user
    ON veterinarians(user_id);

CREATE INDEX idx_clinics_city
    ON clinics(city);

CREATE INDEX idx_clinic_veterinarians_vet
    ON clinic_veterinarians(vet_id);

CREATE INDEX idx_diagnostic_services_clinic
    ON diagnostic_services(clinic_id);
