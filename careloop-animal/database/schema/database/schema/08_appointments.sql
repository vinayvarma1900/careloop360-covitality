CREATE TABLE appointments (
    appointment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    animal_id BIGINT NOT NULL,
    clinic_id BIGINT NOT NULL,
    vet_id BIGINT,
    service_id BIGINT,

    appointment_type VARCHAR(20) NOT NULL
        CHECK (appointment_type IN ('CONSULTATION', 'DIAGNOSTIC')),

    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN (
            'PENDING',
            'CONFIRMED',
            'COMPLETED',
            'CANCELLED'
        )),

    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_appointment_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT fk_appointment_clinic
        FOREIGN KEY (clinic_id) REFERENCES clinics(clinic_id),

    CONSTRAINT fk_appointment_vet
        FOREIGN KEY (vet_id) REFERENCES veterinarians(vet_id),

    CONSTRAINT fk_appointment_service
        FOREIGN KEY (service_id) REFERENCES diagnostic_services(service_id),

    CONSTRAINT chk_appointment_type
        CHECK (
            (appointment_type = 'CONSULTATION'
                AND vet_id IS NOT NULL
                AND service_id IS NULL)
            OR
            (appointment_type = 'DIAGNOSTIC'
                AND service_id IS NOT NULL
                AND vet_id IS NULL)
        )
);