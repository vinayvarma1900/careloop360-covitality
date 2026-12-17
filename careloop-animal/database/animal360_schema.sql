--
-- PostgreSQL database dump
--

\restrict aZOmU6jHBBQpEYITqhZJtzZN58PGA4ZjDETdbRIDzM4LbffoZmKLgbSepEpPYDJ

-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: protect_medical_record_audit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_medical_record_audit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION
        'Clinical audit history cannot be modified or deleted'
        USING ERRCODE = '42501';

    RETURN NULL;
END;
$$;


--
-- Name: protect_prescription_audit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_prescription_audit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION
        'Prescription audit history cannot be modified or deleted'
        USING ERRCODE = '42501';
END;
$$;


--
-- Name: protect_vaccination_audit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_vaccination_audit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION 'Vaccination audit history is append-only'
        USING ERRCODE = '42501';
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: adoption_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.adoption_applications (
    application_id bigint NOT NULL,
    listing_id bigint NOT NULL,
    applicant_id bigint NOT NULL,
    message text,
    application_status character varying(30) DEFAULT 'PENDING'::character varying,
    applied_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_application_status CHECK (((application_status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying])::text[])))
);


--
-- Name: adoption_applications_application_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.adoption_applications ALTER COLUMN application_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.adoption_applications_application_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: adoption_listings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.adoption_listings (
    listing_id bigint NOT NULL,
    organization_id bigint NOT NULL,
    species_id bigint NOT NULL,
    animal_name character varying(100),
    breed character varying(100),
    age_description character varying(100),
    gender character varying(20) DEFAULT 'UNKNOWN'::character varying,
    description text,
    health_status text,
    location text NOT NULL,
    image_url text,
    status character varying(30) DEFAULT 'AVAILABLE'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_adoption_gender CHECK (((gender)::text = ANY ((ARRAY['MALE'::character varying, 'FEMALE'::character varying, 'UNKNOWN'::character varying])::text[]))),
    CONSTRAINT chk_adoption_status CHECK (((status)::text = ANY ((ARRAY['AVAILABLE'::character varying, 'APPLICATION_RECEIVED'::character varying, 'ADOPTED'::character varying, 'INACTIVE'::character varying])::text[])))
);


--
-- Name: adoption_listings_listing_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.adoption_listings ALTER COLUMN listing_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.adoption_listings_listing_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ai_conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_conversations (
    conversation_id bigint NOT NULL,
    user_id bigint NOT NULL,
    animal_id bigint,
    title character varying(200),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: ai_conversations_conversation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ai_conversations ALTER COLUMN conversation_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.ai_conversations_conversation_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ai_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_messages (
    message_id bigint NOT NULL,
    conversation_id bigint NOT NULL,
    sender_type character varying(20) NOT NULL,
    message_content text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_ai_sender CHECK (((sender_type)::text = ANY ((ARRAY['USER'::character varying, 'ASSISTANT'::character varying])::text[])))
);


--
-- Name: ai_messages_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ai_messages ALTER COLUMN message_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.ai_messages_message_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: animals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.animals (
    animal_id bigint NOT NULL,
    owner_id bigint NOT NULL,
    species_id bigint NOT NULL,
    animal_name character varying(100) NOT NULL,
    breed character varying(100),
    date_of_birth date,
    gender character varying(20) DEFAULT 'UNKNOWN'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_animal_gender CHECK (((gender)::text = ANY ((ARRAY['MALE'::character varying, 'FEMALE'::character varying, 'UNKNOWN'::character varying])::text[])))
);


--
-- Name: animals_animal_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.animals ALTER COLUMN animal_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.animals_animal_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    appointment_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    clinic_id bigint NOT NULL,
    vet_id bigint,
    service_id bigint,
    appointment_type character varying(20) NOT NULL,
    appointment_date date NOT NULL,
    appointment_time time without time zone NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    completed_at timestamp with time zone,
    CONSTRAINT appointments_appointment_type_check CHECK (((appointment_type)::text = ANY ((ARRAY['GENERAL_CHECKUP'::character varying, 'VACCINATION'::character varying, 'DIAGNOSTIC'::character varying, 'FOLLOW_UP'::character varying, 'EMERGENCY'::character varying, 'CONSULTATION'::character varying])::text[]))),
    CONSTRAINT appointments_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'CONFIRMED'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying])::text[])))
);


--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.appointments ALTER COLUMN appointment_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.appointments_appointment_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: clinic_veterinarians; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_veterinarians (
    clinic_vet_id bigint NOT NULL,
    clinic_id bigint NOT NULL,
    vet_id bigint NOT NULL
);


--
-- Name: clinic_veterinarians_clinic_vet_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.clinic_veterinarians ALTER COLUMN clinic_vet_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.clinic_veterinarians_clinic_vet_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: clinics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinics (
    clinic_id bigint NOT NULL,
    clinic_name character varying(150) NOT NULL,
    address text NOT NULL,
    city character varying(100) NOT NULL,
    state character varying(100) NOT NULL,
    phone character varying(15),
    opening_time time without time zone,
    closing_time time without time zone,
    verification_status character varying(20) DEFAULT 'PENDING'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_clinic_verification CHECK (((verification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: clinics_clinic_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.clinics ALTER COLUMN clinic_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.clinics_clinic_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: diagnostic_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.diagnostic_services (
    service_id bigint NOT NULL,
    clinic_id bigint NOT NULL,
    service_name character varying(150) NOT NULL,
    description text,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    availability boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_diagnostic_price CHECK ((price >= (0)::numeric))
);


--
-- Name: diagnostic_services_service_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.diagnostic_services ALTER COLUMN service_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.diagnostic_services_service_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: grooming_bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grooming_bookings (
    booking_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    provider_id bigint NOT NULL,
    service_id bigint NOT NULL,
    booking_date date NOT NULL,
    booking_time time without time zone NOT NULL,
    price numeric(10,2) NOT NULL,
    status character varying(30) DEFAULT 'PENDING'::character varying,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_grooming_booking_price CHECK ((price >= (0)::numeric)),
    CONSTRAINT chk_grooming_booking_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'CONFIRMED'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: grooming_bookings_booking_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.grooming_bookings ALTER COLUMN booking_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.grooming_bookings_booking_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: grooming_providers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grooming_providers (
    provider_id bigint NOT NULL,
    user_id bigint NOT NULL,
    business_name character varying(150) NOT NULL,
    address text NOT NULL,
    city character varying(100) NOT NULL,
    state character varying(100) NOT NULL,
    phone character varying(15),
    verification_status character varying(20) DEFAULT 'PENDING'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_grooming_verification CHECK (((verification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: grooming_providers_provider_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.grooming_providers ALTER COLUMN provider_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.grooming_providers_provider_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: grooming_service_species; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grooming_service_species (
    id bigint NOT NULL,
    service_id bigint NOT NULL,
    species_id bigint NOT NULL
);


--
-- Name: grooming_service_species_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.grooming_service_species ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.grooming_service_species_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: grooming_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grooming_services (
    service_id bigint NOT NULL,
    provider_id bigint NOT NULL,
    service_name character varying(150) NOT NULL,
    description text,
    price numeric(10,2) NOT NULL,
    duration_minutes integer NOT NULL,
    is_available boolean DEFAULT true,
    CONSTRAINT chk_grooming_duration CHECK ((duration_minutes > 0)),
    CONSTRAINT chk_grooming_price CHECK ((price >= (0)::numeric))
);


--
-- Name: grooming_services_service_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.grooming_services ALTER COLUMN service_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.grooming_services_service_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: lost_found_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lost_found_reports (
    report_id bigint NOT NULL,
    reported_by bigint NOT NULL,
    species_id bigint NOT NULL,
    animal_name character varying(100),
    report_type character varying(20) NOT NULL,
    description text NOT NULL,
    last_seen_location text NOT NULL,
    contact_number character varying(15),
    image_url text,
    report_status character varying(30) DEFAULT 'ACTIVE'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_lost_found_status CHECK (((report_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'MATCHED'::character varying, 'REUNITED'::character varying, 'CLOSED'::character varying])::text[]))),
    CONSTRAINT chk_lost_found_type CHECK (((report_type)::text = ANY ((ARRAY['LOST'::character varying, 'FOUND'::character varying])::text[])))
);


--
-- Name: lost_found_reports_report_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.lost_found_reports ALTER COLUMN report_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.lost_found_reports_report_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: medical_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_documents (
    document_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    record_id bigint,
    document_name character varying(200) NOT NULL,
    document_type character varying(50),
    file_url text NOT NULL,
    extracted_text text,
    verification_status character varying(30) DEFAULT 'PENDING'::character varying,
    uploaded_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_document_verification CHECK (((verification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: medical_documents_document_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.medical_documents ALTER COLUMN document_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.medical_documents_document_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: medical_record_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_record_audit (
    audit_id bigint NOT NULL,
    record_id bigint NOT NULL,
    changed_by bigint NOT NULL,
    action character varying(20) NOT NULL,
    previous_data jsonb,
    new_data jsonb NOT NULL,
    change_reason text,
    changed_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_medical_audit_action CHECK (((action)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying])::text[]))),
    CONSTRAINT chk_medical_audit_change_reason CHECK ((((action)::text = 'CREATE'::text) OR ((change_reason IS NOT NULL) AND (length(TRIM(BOTH FROM change_reason)) > 0)))),
    CONSTRAINT chk_medical_audit_previous_data CHECK (((((action)::text = 'CREATE'::text) AND (previous_data IS NULL)) OR (((action)::text = 'UPDATE'::text) AND (previous_data IS NOT NULL))))
);


--
-- Name: medical_record_audit_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.medical_record_audit ALTER COLUMN audit_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.medical_record_audit_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: medical_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_records (
    record_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    vet_id bigint,
    appointment_id bigint,
    record_type character varying(50) NOT NULL,
    diagnosis text,
    symptoms text,
    treatment text,
    notes text,
    record_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_medical_clinical_association CHECK ((((vet_id IS NULL) AND (appointment_id IS NULL)) OR ((vet_id IS NOT NULL) AND (appointment_id IS NOT NULL)))),
    CONSTRAINT chk_medical_record_type CHECK (((record_type)::text = ANY ((ARRAY['CONSULTATION'::character varying, 'DIAGNOSIS'::character varying, 'TREATMENT'::character varying, 'SURGERY'::character varying, 'FOLLOW_UP'::character varying])::text[])))
);


--
-- Name: medical_records_record_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.medical_records ALTER COLUMN record_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.medical_records_record_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_preferences (
    preference_id bigint NOT NULL,
    user_id bigint NOT NULL,
    email_enabled boolean DEFAULT true,
    in_app_enabled boolean DEFAULT true,
    sms_enabled boolean DEFAULT false,
    vaccination_alerts boolean DEFAULT true,
    appointment_alerts boolean DEFAULT true,
    medication_alerts boolean DEFAULT true,
    order_alerts boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: notification_preferences_preference_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.notification_preferences ALTER COLUMN preference_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.notification_preferences_preference_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    notification_id bigint NOT NULL,
    user_id bigint NOT NULL,
    animal_id bigint,
    title character varying(200) NOT NULL,
    message text NOT NULL,
    notification_type character varying(50) NOT NULL,
    related_entity_id bigint,
    is_read boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: notifications_notification_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.notifications ALTER COLUMN notification_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.notifications_notification_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    order_item_id bigint NOT NULL,
    order_id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    prescription_id bigint,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_order_item_price CHECK ((unit_price >= (0)::numeric)),
    CONSTRAINT chk_order_item_quantity CHECK ((quantity > 0)),
    CONSTRAINT chk_order_item_subtotal CHECK ((subtotal >= (0)::numeric))
);


--
-- Name: order_items_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.order_items ALTER COLUMN order_item_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.order_items_order_item_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pharmacy_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pharmacy_orders (
    order_id bigint NOT NULL,
    user_id bigint NOT NULL,
    animal_id bigint,
    pharmacy_id bigint NOT NULL,
    order_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    total_amount numeric(10,2) DEFAULT 0 NOT NULL,
    delivery_address text NOT NULL,
    order_status character varying(30) DEFAULT 'PLACED'::character varying,
    payment_status character varying(30) DEFAULT 'PENDING'::character varying,
    CONSTRAINT chk_order_status CHECK (((order_status)::text = ANY ((ARRAY['PLACED'::character varying, 'CONFIRMED'::character varying, 'PROCESSING'::character varying, 'SHIPPED'::character varying, 'DELIVERED'::character varying, 'CANCELLED'::character varying])::text[]))),
    CONSTRAINT chk_order_total CHECK ((total_amount >= (0)::numeric)),
    CONSTRAINT chk_payment_status CHECK (((payment_status)::text = ANY ((ARRAY['PENDING'::character varying, 'PAID'::character varying, 'FAILED'::character varying, 'REFUNDED'::character varying])::text[])))
);


--
-- Name: pharmacy_orders_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pharmacy_orders ALTER COLUMN order_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pharmacy_orders_order_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pharmacy_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pharmacy_products (
    product_id bigint NOT NULL,
    pharmacy_id bigint NOT NULL,
    product_name character varying(150) NOT NULL,
    category character varying(100),
    description text,
    price numeric(10,2) NOT NULL,
    stock_quantity integer DEFAULT 0 NOT NULL,
    requires_prescription boolean DEFAULT false,
    is_available boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_product_price CHECK ((price >= (0)::numeric)),
    CONSTRAINT chk_product_stock CHECK ((stock_quantity >= 0))
);


--
-- Name: pharmacy_products_product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pharmacy_products ALTER COLUMN product_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pharmacy_products_product_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pharmacy_providers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pharmacy_providers (
    pharmacy_id bigint NOT NULL,
    user_id bigint NOT NULL,
    business_name character varying(150) NOT NULL,
    address text NOT NULL,
    city character varying(100) NOT NULL,
    state character varying(100) NOT NULL,
    phone character varying(15),
    verification_status character varying(20) DEFAULT 'PENDING'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_pharmacy_verification CHECK (((verification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: pharmacy_providers_pharmacy_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pharmacy_providers ALTER COLUMN pharmacy_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pharmacy_providers_pharmacy_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: prescription_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_audit (
    audit_id bigint NOT NULL,
    prescription_id bigint NOT NULL,
    changed_by bigint NOT NULL,
    action character varying(20) NOT NULL,
    previous_data jsonb,
    new_data jsonb NOT NULL,
    change_reason text,
    changed_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_prescription_audit_action CHECK (((action)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying])::text[]))),
    CONSTRAINT chk_prescription_audit_reason CHECK ((((action)::text = 'CREATE'::text) OR ((change_reason IS NOT NULL) AND (char_length(btrim(change_reason)) > 0)))),
    CONSTRAINT chk_prescription_audit_snapshot CHECK (((((action)::text = 'CREATE'::text) AND (previous_data IS NULL)) OR (((action)::text = 'UPDATE'::text) AND (previous_data IS NOT NULL))))
);


--
-- Name: prescription_audit_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.prescription_audit ALTER COLUMN audit_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.prescription_audit_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescriptions (
    prescription_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    vet_id bigint NOT NULL,
    medical_record_id bigint NOT NULL,
    medicine_name character varying(150) NOT NULL,
    dosage character varying(100) NOT NULL,
    frequency character varying(100),
    start_date date NOT NULL,
    end_date date,
    instructions text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_prescription_dates CHECK (((end_date IS NULL) OR (end_date >= start_date))),
    CONSTRAINT chk_prescription_dosage CHECK ((char_length(btrim((dosage)::text)) > 0)),
    CONSTRAINT chk_prescription_medicine_name CHECK ((char_length(btrim((medicine_name)::text)) > 0))
);


--
-- Name: prescriptions_prescription_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.prescriptions ALTER COLUMN prescription_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.prescriptions_prescription_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: reminders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reminders (
    reminder_id bigint NOT NULL,
    user_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    reminder_type character varying(50) NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    due_at timestamp without time zone NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reminder_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying])::text[])))
);


--
-- Name: reminders_reminder_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.reminders ALTER COLUMN reminder_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.reminders_reminder_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: rescue_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rescue_reports (
    rescue_id bigint NOT NULL,
    reported_by bigint NOT NULL,
    species_id bigint NOT NULL,
    animal_description text NOT NULL,
    location text NOT NULL,
    contact_number character varying(15),
    image_url text,
    urgency_level character varying(20) DEFAULT 'MEDIUM'::character varying,
    status character varying(30) DEFAULT 'REPORTED'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_rescue_status CHECK (((status)::text = ANY ((ARRAY['REPORTED'::character varying, 'ASSIGNED'::character varying, 'IN_PROGRESS'::character varying, 'RESOLVED'::character varying, 'CLOSED'::character varying])::text[]))),
    CONSTRAINT chk_rescue_urgency CHECK (((urgency_level)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[])))
);


--
-- Name: rescue_reports_rescue_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.rescue_reports ALTER COLUMN rescue_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.rescue_reports_rescue_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: species; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.species (
    species_id bigint NOT NULL,
    animal_group character varying(50) NOT NULL,
    species_name character varying(100) NOT NULL,
    common_name character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: species_species_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.species ALTER COLUMN species_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.species_species_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    user_id bigint NOT NULL,
    full_name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash character varying(255) NOT NULL,
    phone character varying(15),
    role character varying(30) DEFAULT 'OWNER'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_user_role CHECK (((role)::text = ANY ((ARRAY['OWNER'::character varying, 'VETERINARIAN'::character varying, 'GROOMING_PROVIDER'::character varying, 'PHARMACY_PROVIDER'::character varying, 'RESCUE_ORGANIZATION'::character varying, 'ADMIN'::character varying])::text[])))
);


--
-- Name: users_user_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN user_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: vaccination_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vaccination_audit (
    audit_id bigint NOT NULL,
    vaccination_id bigint NOT NULL,
    changed_by bigint NOT NULL,
    action character varying(20) NOT NULL,
    previous_data jsonb,
    new_data jsonb NOT NULL,
    change_reason text,
    changed_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_vaccination_audit_action CHECK (((action)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying])::text[]))),
    CONSTRAINT chk_vaccination_audit_data CHECK (((((action)::text = 'CREATE'::text) AND (previous_data IS NULL)) OR (((action)::text = 'UPDATE'::text) AND (previous_data IS NOT NULL) AND (change_reason IS NOT NULL) AND (btrim(change_reason) <> ''::text))))
);


--
-- Name: vaccination_audit_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.vaccination_audit ALTER COLUMN audit_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.vaccination_audit_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: vaccinations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vaccinations (
    vaccination_id bigint NOT NULL,
    animal_id bigint NOT NULL,
    vaccine_name character varying(150) NOT NULL,
    dose_number integer,
    administered_date date,
    next_due_date date,
    administered_by bigint,
    status character varying(30) DEFAULT 'PENDING'::character varying,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    appointment_id bigint,
    CONSTRAINT chk_vaccination_clinical_association CHECK ((((appointment_id IS NULL) AND (administered_by IS NULL)) OR ((appointment_id IS NOT NULL) AND (administered_by IS NOT NULL)))),
    CONSTRAINT chk_vaccination_clinical_details CHECK (((appointment_id IS NULL) OR ((vaccine_name IS NOT NULL) AND (btrim((vaccine_name)::text) <> ''::text) AND (dose_number IS NOT NULL) AND (dose_number > 0) AND (administered_date IS NOT NULL) AND (status IS NOT NULL) AND ((status)::text = 'COMPLETED'::text)))),
    CONSTRAINT chk_vaccination_dates CHECK (((next_due_date IS NULL) OR (administered_date IS NULL) OR (next_due_date >= administered_date))),
    CONSTRAINT chk_vaccination_dose CHECK (((dose_number IS NULL) OR (dose_number > 0))),
    CONSTRAINT chk_vaccination_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'COMPLETED'::character varying, 'OVERDUE'::character varying])::text[])))
);


--
-- Name: vaccinations_vaccination_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.vaccinations ALTER COLUMN vaccination_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.vaccinations_vaccination_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: veterinarians; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.veterinarians (
    vet_id bigint NOT NULL,
    user_id bigint NOT NULL,
    qualification character varying(150) NOT NULL,
    specialization character varying(150),
    experience_years integer DEFAULT 0,
    license_number character varying(100),
    verification_status character varying(20) DEFAULT 'PENDING'::character varying,
    CONSTRAINT chk_vet_experience CHECK ((experience_years >= 0)),
    CONSTRAINT chk_vet_verification CHECK (((verification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: veterinarians_vet_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.veterinarians ALTER COLUMN vet_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.veterinarians_vet_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: adoption_applications adoption_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_applications
    ADD CONSTRAINT adoption_applications_pkey PRIMARY KEY (application_id);


--
-- Name: adoption_listings adoption_listings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_listings
    ADD CONSTRAINT adoption_listings_pkey PRIMARY KEY (listing_id);


--
-- Name: ai_conversations ai_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_conversations
    ADD CONSTRAINT ai_conversations_pkey PRIMARY KEY (conversation_id);


--
-- Name: ai_messages ai_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_messages
    ADD CONSTRAINT ai_messages_pkey PRIMARY KEY (message_id);


--
-- Name: animals animals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animals
    ADD CONSTRAINT animals_pkey PRIMARY KEY (animal_id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (appointment_id);


--
-- Name: clinic_veterinarians clinic_veterinarians_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_veterinarians
    ADD CONSTRAINT clinic_veterinarians_pkey PRIMARY KEY (clinic_vet_id);


--
-- Name: clinics clinics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_pkey PRIMARY KEY (clinic_id);


--
-- Name: diagnostic_services diagnostic_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnostic_services
    ADD CONSTRAINT diagnostic_services_pkey PRIMARY KEY (service_id);


--
-- Name: grooming_bookings grooming_bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_bookings
    ADD CONSTRAINT grooming_bookings_pkey PRIMARY KEY (booking_id);


--
-- Name: grooming_providers grooming_providers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_providers
    ADD CONSTRAINT grooming_providers_pkey PRIMARY KEY (provider_id);


--
-- Name: grooming_providers grooming_providers_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_providers
    ADD CONSTRAINT grooming_providers_user_id_key UNIQUE (user_id);


--
-- Name: grooming_service_species grooming_service_species_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_service_species
    ADD CONSTRAINT grooming_service_species_pkey PRIMARY KEY (id);


--
-- Name: grooming_services grooming_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_services
    ADD CONSTRAINT grooming_services_pkey PRIMARY KEY (service_id);


--
-- Name: lost_found_reports lost_found_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lost_found_reports
    ADD CONSTRAINT lost_found_reports_pkey PRIMARY KEY (report_id);


--
-- Name: medical_documents medical_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT medical_documents_pkey PRIMARY KEY (document_id);


--
-- Name: medical_record_audit medical_record_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record_audit
    ADD CONSTRAINT medical_record_audit_pkey PRIMARY KEY (audit_id);


--
-- Name: medical_records medical_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT medical_records_pkey PRIMARY KEY (record_id);


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_pkey PRIMARY KEY (preference_id);


--
-- Name: notification_preferences notification_preferences_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_user_id_key UNIQUE (user_id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (notification_id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (order_item_id);


--
-- Name: pharmacy_orders pharmacy_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_orders
    ADD CONSTRAINT pharmacy_orders_pkey PRIMARY KEY (order_id);


--
-- Name: pharmacy_products pharmacy_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_products
    ADD CONSTRAINT pharmacy_products_pkey PRIMARY KEY (product_id);


--
-- Name: pharmacy_providers pharmacy_providers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_providers
    ADD CONSTRAINT pharmacy_providers_pkey PRIMARY KEY (pharmacy_id);


--
-- Name: pharmacy_providers pharmacy_providers_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_providers
    ADD CONSTRAINT pharmacy_providers_user_id_key UNIQUE (user_id);


--
-- Name: prescription_audit prescription_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_audit
    ADD CONSTRAINT prescription_audit_pkey PRIMARY KEY (audit_id);


--
-- Name: prescriptions prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (prescription_id);


--
-- Name: reminders reminders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_pkey PRIMARY KEY (reminder_id);


--
-- Name: rescue_reports rescue_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rescue_reports
    ADD CONSTRAINT rescue_reports_pkey PRIMARY KEY (rescue_id);


--
-- Name: species species_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.species
    ADD CONSTRAINT species_pkey PRIMARY KEY (species_id);


--
-- Name: species species_species_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.species
    ADD CONSTRAINT species_species_name_key UNIQUE (species_name);


--
-- Name: adoption_applications uq_adoption_applicant; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_applications
    ADD CONSTRAINT uq_adoption_applicant UNIQUE (listing_id, applicant_id);


--
-- Name: appointments uq_appointment_clinical_identity; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT uq_appointment_clinical_identity UNIQUE (appointment_id, animal_id, vet_id);


--
-- Name: clinic_veterinarians uq_clinic_vet; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_veterinarians
    ADD CONSTRAINT uq_clinic_vet UNIQUE (clinic_id, vet_id);


--
-- Name: grooming_services uq_grooming_service_provider; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_services
    ADD CONSTRAINT uq_grooming_service_provider UNIQUE (service_id, provider_id);


--
-- Name: grooming_service_species uq_grooming_service_species; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_service_species
    ADD CONSTRAINT uq_grooming_service_species UNIQUE (service_id, species_id);


--
-- Name: medical_records uq_medical_record_clinical_identity; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT uq_medical_record_clinical_identity UNIQUE (record_id, animal_id, vet_id);


--
-- Name: pharmacy_products uq_product_pharmacy; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_products
    ADD CONSTRAINT uq_product_pharmacy UNIQUE (product_id, pharmacy_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- Name: vaccination_audit vaccination_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccination_audit
    ADD CONSTRAINT vaccination_audit_pkey PRIMARY KEY (audit_id);


--
-- Name: vaccinations vaccinations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccinations
    ADD CONSTRAINT vaccinations_pkey PRIMARY KEY (vaccination_id);


--
-- Name: veterinarians veterinarians_license_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.veterinarians
    ADD CONSTRAINT veterinarians_license_number_key UNIQUE (license_number);


--
-- Name: veterinarians veterinarians_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.veterinarians
    ADD CONSTRAINT veterinarians_pkey PRIMARY KEY (vet_id);


--
-- Name: veterinarians veterinarians_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.veterinarians
    ADD CONSTRAINT veterinarians_user_id_key UNIQUE (user_id);


--
-- Name: idx_adoption_applications_listing; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adoption_applications_listing ON public.adoption_applications USING btree (listing_id);


--
-- Name: idx_adoption_listings_species; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adoption_listings_species ON public.adoption_listings USING btree (species_id);


--
-- Name: idx_adoption_listings_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adoption_listings_status ON public.adoption_listings USING btree (status);


--
-- Name: idx_ai_conversations_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_conversations_user ON public.ai_conversations USING btree (user_id);


--
-- Name: idx_ai_messages_conversation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_messages_conversation ON public.ai_messages USING btree (conversation_id);


--
-- Name: idx_clinic_veterinarians_vet; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinic_veterinarians_vet ON public.clinic_veterinarians USING btree (vet_id);


--
-- Name: idx_clinics_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinics_city ON public.clinics USING btree (city);


--
-- Name: idx_diagnostic_services_clinic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_diagnostic_services_clinic ON public.diagnostic_services USING btree (clinic_id);


--
-- Name: idx_grooming_bookings_animal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grooming_bookings_animal ON public.grooming_bookings USING btree (animal_id);


--
-- Name: idx_grooming_bookings_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grooming_bookings_date ON public.grooming_bookings USING btree (booking_date);


--
-- Name: idx_grooming_providers_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grooming_providers_city ON public.grooming_providers USING btree (city);


--
-- Name: idx_grooming_services_provider; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grooming_services_provider ON public.grooming_services USING btree (provider_id);


--
-- Name: idx_lost_found_species; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lost_found_species ON public.lost_found_reports USING btree (species_id);


--
-- Name: idx_lost_found_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lost_found_status ON public.lost_found_reports USING btree (report_status);


--
-- Name: idx_medical_audit_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_audit_record ON public.medical_record_audit USING btree (record_id, changed_at);


--
-- Name: idx_medical_documents_animal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_documents_animal ON public.medical_documents USING btree (animal_id);


--
-- Name: idx_medical_records_animal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medical_records_animal ON public.medical_records USING btree (animal_id);


--
-- Name: idx_notifications_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_unread ON public.notifications USING btree (user_id, is_read);


--
-- Name: idx_notifications_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user ON public.notifications USING btree (user_id);


--
-- Name: idx_order_items_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_order ON public.order_items USING btree (order_id);


--
-- Name: idx_pharmacy_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pharmacy_orders_status ON public.pharmacy_orders USING btree (order_status);


--
-- Name: idx_pharmacy_orders_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pharmacy_orders_user ON public.pharmacy_orders USING btree (user_id);


--
-- Name: idx_pharmacy_products_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pharmacy_products_name ON public.pharmacy_products USING btree (product_name);


--
-- Name: idx_pharmacy_products_provider; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pharmacy_products_provider ON public.pharmacy_products USING btree (pharmacy_id);


--
-- Name: idx_pharmacy_providers_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pharmacy_providers_city ON public.pharmacy_providers USING btree (city);


--
-- Name: idx_prescription_audit_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescription_audit_history ON public.prescription_audit USING btree (prescription_id, audit_id);


--
-- Name: idx_prescriptions_animal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_animal ON public.prescriptions USING btree (animal_id);


--
-- Name: idx_prescriptions_animal_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_animal_start ON public.prescriptions USING btree (animal_id, start_date DESC, prescription_id DESC);


--
-- Name: idx_prescriptions_medical_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_medical_record ON public.prescriptions USING btree (medical_record_id);


--
-- Name: idx_reminders_due_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_due_at ON public.reminders USING btree (due_at);


--
-- Name: idx_reminders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_status ON public.reminders USING btree (status);


--
-- Name: idx_rescue_reports_species; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rescue_reports_species ON public.rescue_reports USING btree (species_id);


--
-- Name: idx_rescue_reports_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rescue_reports_status ON public.rescue_reports USING btree (status);


--
-- Name: idx_vaccination_audit_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vaccination_audit_history ON public.vaccination_audit USING btree (vaccination_id, audit_id);


--
-- Name: idx_vaccinations_administered_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vaccinations_administered_by ON public.vaccinations USING btree (administered_by);


--
-- Name: idx_vaccinations_animal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vaccinations_animal ON public.vaccinations USING btree (animal_id);


--
-- Name: idx_vaccinations_animal_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vaccinations_animal_history ON public.vaccinations USING btree (animal_id, administered_date DESC, vaccination_id DESC);


--
-- Name: idx_vaccinations_appointment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vaccinations_appointment ON public.vaccinations USING btree (appointment_id);


--
-- Name: idx_vaccinations_due_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vaccinations_due_date ON public.vaccinations USING btree (next_due_date);


--
-- Name: idx_veterinarians_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_veterinarians_user ON public.veterinarians USING btree (user_id);


--
-- Name: medical_record_audit trg_protect_medical_record_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_protect_medical_record_audit BEFORE DELETE OR UPDATE OR TRUNCATE ON public.medical_record_audit FOR EACH STATEMENT EXECUTE FUNCTION public.protect_medical_record_audit();


--
-- Name: prescription_audit trg_protect_prescription_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_protect_prescription_audit BEFORE DELETE OR UPDATE OR TRUNCATE ON public.prescription_audit FOR EACH STATEMENT EXECUTE FUNCTION public.protect_prescription_audit();


--
-- Name: vaccination_audit trg_protect_vaccination_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_protect_vaccination_audit BEFORE DELETE OR UPDATE OR TRUNCATE ON public.vaccination_audit FOR EACH STATEMENT EXECUTE FUNCTION public.protect_vaccination_audit();


--
-- Name: adoption_listings fk_adoption_organization; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_listings
    ADD CONSTRAINT fk_adoption_organization FOREIGN KEY (organization_id) REFERENCES public.users(user_id);


--
-- Name: adoption_listings fk_adoption_species; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_listings
    ADD CONSTRAINT fk_adoption_species FOREIGN KEY (species_id) REFERENCES public.species(species_id);


--
-- Name: ai_conversations fk_ai_conversation_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_conversations
    ADD CONSTRAINT fk_ai_conversation_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: ai_conversations fk_ai_conversation_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_conversations
    ADD CONSTRAINT fk_ai_conversation_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: ai_messages fk_ai_message_conversation; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_messages
    ADD CONSTRAINT fk_ai_message_conversation FOREIGN KEY (conversation_id) REFERENCES public.ai_conversations(conversation_id);


--
-- Name: animals fk_animal_owner; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animals
    ADD CONSTRAINT fk_animal_owner FOREIGN KEY (owner_id) REFERENCES public.users(user_id);


--
-- Name: animals fk_animal_species; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animals
    ADD CONSTRAINT fk_animal_species FOREIGN KEY (species_id) REFERENCES public.species(species_id);


--
-- Name: adoption_applications fk_application_listing; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_applications
    ADD CONSTRAINT fk_application_listing FOREIGN KEY (listing_id) REFERENCES public.adoption_listings(listing_id);


--
-- Name: adoption_applications fk_application_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adoption_applications
    ADD CONSTRAINT fk_application_user FOREIGN KEY (applicant_id) REFERENCES public.users(user_id);


--
-- Name: appointments fk_appointment_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointment_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: appointments fk_appointment_clinic; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointment_clinic FOREIGN KEY (clinic_id) REFERENCES public.clinics(clinic_id);


--
-- Name: appointments fk_appointment_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointment_service FOREIGN KEY (service_id) REFERENCES public.diagnostic_services(service_id);


--
-- Name: appointments fk_appointment_vet; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointment_vet FOREIGN KEY (vet_id) REFERENCES public.veterinarians(vet_id);


--
-- Name: clinic_veterinarians fk_cv_clinic; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_veterinarians
    ADD CONSTRAINT fk_cv_clinic FOREIGN KEY (clinic_id) REFERENCES public.clinics(clinic_id);


--
-- Name: clinic_veterinarians fk_cv_vet; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_veterinarians
    ADD CONSTRAINT fk_cv_vet FOREIGN KEY (vet_id) REFERENCES public.veterinarians(vet_id);


--
-- Name: diagnostic_services fk_diagnostic_clinic; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.diagnostic_services
    ADD CONSTRAINT fk_diagnostic_clinic FOREIGN KEY (clinic_id) REFERENCES public.clinics(clinic_id);


--
-- Name: medical_documents fk_document_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT fk_document_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: medical_documents fk_document_record; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_documents
    ADD CONSTRAINT fk_document_record FOREIGN KEY (record_id) REFERENCES public.medical_records(record_id);


--
-- Name: grooming_bookings fk_grooming_booking_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_bookings
    ADD CONSTRAINT fk_grooming_booking_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: grooming_bookings fk_grooming_booking_provider; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_bookings
    ADD CONSTRAINT fk_grooming_booking_provider FOREIGN KEY (provider_id) REFERENCES public.grooming_providers(provider_id);


--
-- Name: grooming_bookings fk_grooming_booking_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_bookings
    ADD CONSTRAINT fk_grooming_booking_service FOREIGN KEY (service_id, provider_id) REFERENCES public.grooming_services(service_id, provider_id);


--
-- Name: grooming_services fk_grooming_service_provider; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_services
    ADD CONSTRAINT fk_grooming_service_provider FOREIGN KEY (provider_id) REFERENCES public.grooming_providers(provider_id);


--
-- Name: grooming_providers fk_grooming_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_providers
    ADD CONSTRAINT fk_grooming_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: grooming_service_species fk_gss_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_service_species
    ADD CONSTRAINT fk_gss_service FOREIGN KEY (service_id) REFERENCES public.grooming_services(service_id);


--
-- Name: grooming_service_species fk_gss_species; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grooming_service_species
    ADD CONSTRAINT fk_gss_species FOREIGN KEY (species_id) REFERENCES public.species(species_id);


--
-- Name: lost_found_reports fk_lost_found_species; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lost_found_reports
    ADD CONSTRAINT fk_lost_found_species FOREIGN KEY (species_id) REFERENCES public.species(species_id);


--
-- Name: lost_found_reports fk_lost_found_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lost_found_reports
    ADD CONSTRAINT fk_lost_found_user FOREIGN KEY (reported_by) REFERENCES public.users(user_id);


--
-- Name: medical_records fk_medical_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT fk_medical_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: medical_records fk_medical_appointment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT fk_medical_appointment FOREIGN KEY (appointment_id) REFERENCES public.appointments(appointment_id) ON DELETE RESTRICT;


--
-- Name: medical_record_audit fk_medical_audit_record; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record_audit
    ADD CONSTRAINT fk_medical_audit_record FOREIGN KEY (record_id) REFERENCES public.medical_records(record_id) ON DELETE RESTRICT;


--
-- Name: medical_record_audit fk_medical_audit_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_record_audit
    ADD CONSTRAINT fk_medical_audit_user FOREIGN KEY (changed_by) REFERENCES public.users(user_id) ON DELETE RESTRICT;


--
-- Name: medical_records fk_medical_vet; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_records
    ADD CONSTRAINT fk_medical_vet FOREIGN KEY (vet_id) REFERENCES public.veterinarians(vet_id);


--
-- Name: notifications fk_notification_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT fk_notification_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: notification_preferences fk_notification_preference_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT fk_notification_preference_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: notifications fk_notification_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: pharmacy_orders fk_order_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_orders
    ADD CONSTRAINT fk_order_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: order_items fk_order_item_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_order_item_order FOREIGN KEY (order_id) REFERENCES public.pharmacy_orders(order_id);


--
-- Name: order_items fk_order_item_prescription; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_order_item_prescription FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(prescription_id);


--
-- Name: order_items fk_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_order_item_product FOREIGN KEY (product_id) REFERENCES public.pharmacy_products(product_id);


--
-- Name: pharmacy_orders fk_order_pharmacy; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_orders
    ADD CONSTRAINT fk_order_pharmacy FOREIGN KEY (pharmacy_id) REFERENCES public.pharmacy_providers(pharmacy_id);


--
-- Name: pharmacy_orders fk_order_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_orders
    ADD CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: pharmacy_providers fk_pharmacy_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_providers
    ADD CONSTRAINT fk_pharmacy_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: prescriptions fk_prescription_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT fk_prescription_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: prescription_audit fk_prescription_audit_prescription; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_audit
    ADD CONSTRAINT fk_prescription_audit_prescription FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(prescription_id) ON DELETE RESTRICT;


--
-- Name: prescription_audit fk_prescription_audit_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_audit
    ADD CONSTRAINT fk_prescription_audit_user FOREIGN KEY (changed_by) REFERENCES public.users(user_id) ON DELETE RESTRICT;


--
-- Name: prescriptions fk_prescription_clinical_identity; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT fk_prescription_clinical_identity FOREIGN KEY (medical_record_id, animal_id, vet_id) REFERENCES public.medical_records(record_id, animal_id, vet_id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: prescriptions fk_prescription_record; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT fk_prescription_record FOREIGN KEY (medical_record_id) REFERENCES public.medical_records(record_id);


--
-- Name: prescriptions fk_prescription_vet; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT fk_prescription_vet FOREIGN KEY (vet_id) REFERENCES public.veterinarians(vet_id);


--
-- Name: pharmacy_products fk_product_pharmacy; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pharmacy_products
    ADD CONSTRAINT fk_product_pharmacy FOREIGN KEY (pharmacy_id) REFERENCES public.pharmacy_providers(pharmacy_id);


--
-- Name: reminders fk_reminder_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT fk_reminder_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: reminders fk_reminder_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT fk_reminder_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- Name: rescue_reports fk_rescue_reporter; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rescue_reports
    ADD CONSTRAINT fk_rescue_reporter FOREIGN KEY (reported_by) REFERENCES public.users(user_id);


--
-- Name: rescue_reports fk_rescue_species; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rescue_reports
    ADD CONSTRAINT fk_rescue_species FOREIGN KEY (species_id) REFERENCES public.species(species_id);


--
-- Name: vaccinations fk_vaccination_animal; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccinations
    ADD CONSTRAINT fk_vaccination_animal FOREIGN KEY (animal_id) REFERENCES public.animals(animal_id);


--
-- Name: vaccination_audit fk_vaccination_audit_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccination_audit
    ADD CONSTRAINT fk_vaccination_audit_user FOREIGN KEY (changed_by) REFERENCES public.users(user_id) ON DELETE RESTRICT;


--
-- Name: vaccination_audit fk_vaccination_audit_vaccination; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccination_audit
    ADD CONSTRAINT fk_vaccination_audit_vaccination FOREIGN KEY (vaccination_id) REFERENCES public.vaccinations(vaccination_id) ON DELETE RESTRICT;


--
-- Name: vaccinations fk_vaccination_clinical_appointment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccinations
    ADD CONSTRAINT fk_vaccination_clinical_appointment FOREIGN KEY (appointment_id, animal_id, administered_by) REFERENCES public.appointments(appointment_id, animal_id, vet_id) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: vaccinations fk_vaccination_vet; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vaccinations
    ADD CONSTRAINT fk_vaccination_vet FOREIGN KEY (administered_by) REFERENCES public.veterinarians(vet_id);


--
-- Name: veterinarians fk_vet_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.veterinarians
    ADD CONSTRAINT fk_vet_user FOREIGN KEY (user_id) REFERENCES public.users(user_id);


--
-- PostgreSQL database dump complete
--

\unrestrict aZOmU6jHBBQpEYITqhZJtzZN58PGA4ZjDETdbRIDzM4LbffoZmKLgbSepEpPYDJ

