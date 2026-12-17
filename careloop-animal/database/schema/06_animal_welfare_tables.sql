
-- ==========================================
-- ANIMAL360 AI
-- ANIMAL WELFARE TABLES
-- ==========================================

-- 1. Rescue Reports
CREATE TABLE rescue_reports (
    rescue_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reported_by BIGINT NOT NULL,
    species_id BIGINT NOT NULL,
    animal_description TEXT NOT NULL,
    location TEXT NOT NULL,
    contact_number VARCHAR(15),
    image_url TEXT,
    urgency_level VARCHAR(20) DEFAULT 'MEDIUM',
    status VARCHAR(30) DEFAULT 'REPORTED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_rescue_reporter
        FOREIGN KEY (reported_by) REFERENCES users(user_id),

    CONSTRAINT fk_rescue_species
        FOREIGN KEY (species_id) REFERENCES species(species_id),

    CONSTRAINT chk_rescue_urgency
        CHECK (urgency_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),

    CONSTRAINT chk_rescue_status
        CHECK (status IN ('REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'))
);


-- 2. Adoption Listings
CREATE TABLE adoption_listings (
    listing_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id BIGINT NOT NULL,
    species_id BIGINT NOT NULL,
    animal_name VARCHAR(100),
    breed VARCHAR(100),
    age_description VARCHAR(100),
    gender VARCHAR(20) DEFAULT 'UNKNOWN',
    description TEXT,
    health_status TEXT,
    location TEXT NOT NULL,
    image_url TEXT,
    status VARCHAR(30) DEFAULT 'AVAILABLE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_adoption_organization
        FOREIGN KEY (organization_id) REFERENCES users(user_id),

    CONSTRAINT fk_adoption_species
        FOREIGN KEY (species_id) REFERENCES species(species_id),

    CONSTRAINT chk_adoption_gender
        CHECK (gender IN ('MALE', 'FEMALE', 'UNKNOWN')),

    CONSTRAINT chk_adoption_status
        CHECK (status IN ('AVAILABLE', 'APPLICATION_RECEIVED', 'ADOPTED', 'INACTIVE'))
);


-- 3. Adoption Applications
CREATE TABLE adoption_applications (
    application_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    listing_id BIGINT NOT NULL,
    applicant_id BIGINT NOT NULL,
    message TEXT,
    application_status VARCHAR(30) DEFAULT 'PENDING',
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_application_listing
        FOREIGN KEY (listing_id) REFERENCES adoption_listings(listing_id),

    CONSTRAINT fk_application_user
        FOREIGN KEY (applicant_id) REFERENCES users(user_id),

    CONSTRAINT chk_application_status
        CHECK (application_status IN ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),

    CONSTRAINT uq_adoption_applicant
        UNIQUE (listing_id, applicant_id)
);


-- 4. Lost and Found Reports
CREATE TABLE lost_found_reports (
    report_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reported_by BIGINT NOT NULL,
    species_id BIGINT NOT NULL,
    animal_name VARCHAR(100),
    report_type VARCHAR(20) NOT NULL,
    description TEXT NOT NULL,
    last_seen_location TEXT NOT NULL,
    contact_number VARCHAR(15),
    image_url TEXT,
    report_status VARCHAR(30) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_lost_found_user
        FOREIGN KEY (reported_by) REFERENCES users(user_id),

    CONSTRAINT fk_lost_found_species
        FOREIGN KEY (species_id) REFERENCES species(species_id),

    CONSTRAINT chk_lost_found_type
        CHECK (report_type IN ('LOST', 'FOUND')),

    CONSTRAINT chk_lost_found_status
        CHECK (report_status IN ('ACTIVE', 'MATCHED', 'REUNITED', 'CLOSED'))
);


-- ==========================================
-- INDEXES
-- ==========================================

CREATE INDEX idx_rescue_reports_status
    ON rescue_reports(status);

CREATE INDEX idx_rescue_reports_species
    ON rescue_reports(species_id);

CREATE INDEX idx_adoption_listings_status
    ON adoption_listings(status);

CREATE INDEX idx_adoption_listings_species
    ON adoption_listings(species_id);

CREATE INDEX idx_adoption_applications_listing
    ON adoption_applications(listing_id);

CREATE INDEX idx_lost_found_status
    ON lost_found_reports(report_status);

CREATE INDEX idx_lost_found_species
    ON lost_found_reports(species_id);
