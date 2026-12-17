
-- ==========================================
-- ANIMAL360 AI
-- GROOMING SERVICES TABLES
-- ==========================================

-- 1. Grooming Providers
CREATE TABLE grooming_providers (
    provider_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    business_name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    phone VARCHAR(15),
    verification_status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_grooming_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT chk_grooming_verification
        CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED'))
);


-- 2. Grooming Services
CREATE TABLE grooming_services (
    service_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    provider_id BIGINT NOT NULL,
    service_name VARCHAR(150) NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    duration_minutes INTEGER NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,

    CONSTRAINT fk_grooming_service_provider
        FOREIGN KEY (provider_id)
        REFERENCES grooming_providers(provider_id),

    CONSTRAINT chk_grooming_price
        CHECK (price >= 0),

    CONSTRAINT chk_grooming_duration
        CHECK (duration_minutes > 0),

    CONSTRAINT uq_grooming_service_provider
        UNIQUE (service_id, provider_id)
);


-- 3. Species supported by each grooming service
CREATE TABLE grooming_service_species (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    service_id BIGINT NOT NULL,
    species_id BIGINT NOT NULL,

    CONSTRAINT fk_gss_service
        FOREIGN KEY (service_id)
        REFERENCES grooming_services(service_id),

    CONSTRAINT fk_gss_species
        FOREIGN KEY (species_id)
        REFERENCES species(species_id),

    CONSTRAINT uq_grooming_service_species
        UNIQUE (service_id, species_id)
);


-- 4. Grooming Bookings
CREATE TABLE grooming_bookings (
    booking_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    animal_id BIGINT NOT NULL,
    provider_id BIGINT NOT NULL,
    service_id BIGINT NOT NULL,
    booking_date DATE NOT NULL,
    booking_time TIME NOT NULL,
    price NUMERIC(10,2) NOT NULL,
    status VARCHAR(30) DEFAULT 'PENDING',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_grooming_booking_animal
        FOREIGN KEY (animal_id)
        REFERENCES animals(animal_id),

    CONSTRAINT fk_grooming_booking_provider
        FOREIGN KEY (provider_id)
        REFERENCES grooming_providers(provider_id),

    CONSTRAINT fk_grooming_booking_service
        FOREIGN KEY (service_id, provider_id)
        REFERENCES grooming_services(service_id, provider_id),

    CONSTRAINT chk_grooming_booking_price
        CHECK (price >= 0),

    CONSTRAINT chk_grooming_booking_status
        CHECK (
            status IN (
                'PENDING',
                'CONFIRMED',
                'COMPLETED',
                'CANCELLED',
                'REJECTED'
            )
        )
);


-- ==========================================
-- INDEXES
-- ==========================================

CREATE INDEX idx_grooming_providers_city
    ON grooming_providers(city);

CREATE INDEX idx_grooming_services_provider
    ON grooming_services(provider_id);

CREATE INDEX idx_grooming_bookings_animal
    ON grooming_bookings(animal_id);

CREATE INDEX idx_grooming_bookings_date
    ON grooming_bookings(booking_date);
