
-- ==========================================
-- ANIMAL360 AI
-- ANIMAL HEALTH PASSPORT TABLES
-- ==========================================

-- 1. Medical Records
CREATE TABLE medical_records (
    record_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    animal_id BIGINT NOT NULL,
    vet_id BIGINT,
    appointment_id BIGINT,
    record_type VARCHAR(50) NOT NULL,
    diagnosis TEXT,
    symptoms TEXT,
    treatment TEXT,
    notes TEXT,
    record_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_medical_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT fk_medical_vet
        FOREIGN KEY (vet_id) REFERENCES veterinarians(vet_id)
);


-- 2. Vaccinations
CREATE TABLE vaccinations (
    vaccination_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    animal_id BIGINT NOT NULL,
    vaccine_name VARCHAR(150) NOT NULL,
    dose_number INTEGER,
    administered_date DATE,
    next_due_date DATE,
    administered_by BIGINT,
    status VARCHAR(30) DEFAULT 'PENDING',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_vaccination_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT fk_vaccination_vet
        FOREIGN KEY (administered_by) REFERENCES veterinarians(vet_id),

    CONSTRAINT chk_vaccination_status
        CHECK (status IN ('PENDING', 'COMPLETED', 'OVERDUE')),

    CONSTRAINT chk_vaccination_dose
        CHECK (dose_number IS NULL OR dose_number > 0),

    CONSTRAINT chk_vaccination_dates
        CHECK (
            next_due_date IS NULL
            OR administered_date IS NULL
            OR next_due_date >= administered_date
        )
);


-- 3. Prescriptions
CREATE TABLE prescriptions (
    prescription_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    animal_id BIGINT NOT NULL,
    vet_id BIGINT NOT NULL,
    medical_record_id BIGINT NOT NULL,
    medicine_name VARCHAR(150) NOT NULL,
    dosage VARCHAR(100) NOT NULL,
    frequency VARCHAR(100),
    start_date DATE NOT NULL,
    end_date DATE,
    instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_prescription_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT fk_prescription_vet
        FOREIGN KEY (vet_id) REFERENCES veterinarians(vet_id),

    CONSTRAINT fk_prescription_record
        FOREIGN KEY (medical_record_id) REFERENCES medical_records(record_id),

    CONSTRAINT chk_prescription_dates
        CHECK (end_date IS NULL OR end_date >= start_date)
);


-- 4. Medical Documents
CREATE TABLE medical_documents (
    document_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    animal_id BIGINT NOT NULL,
    record_id BIGINT,
    document_name VARCHAR(200) NOT NULL,
    document_type VARCHAR(50),
    file_url TEXT NOT NULL,
    extracted_text TEXT,
    verification_status VARCHAR(30) DEFAULT 'PENDING',
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_document_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT fk_document_record
        FOREIGN KEY (record_id) REFERENCES medical_records(record_id),

    CONSTRAINT chk_document_verification
        CHECK (
            verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')
        )
);


-- ==========================================
-- INDEXES FOR FASTER SEARCHING
-- ==========================================

CREATE INDEX idx_medical_records_animal
    ON medical_records(animal_id);

CREATE INDEX idx_vaccinations_animal
    ON vaccinations(animal_id);

CREATE INDEX idx_vaccinations_due_date
    ON vaccinations(next_due_date);

CREATE INDEX idx_prescriptions_animal
    ON prescriptions(animal_id);

CREATE INDEX idx_medical_documents_animal
    ON medical_documents(animal_id);
