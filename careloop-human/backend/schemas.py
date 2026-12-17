
from datetime import datetime, time, timedelta
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)


# ---------------- PATIENT SCHEMAS ----------------

class PatientRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    verification_token: str = Field(min_length=32, max_length=128)


class PatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    created_at: datetime

    preferred_language: str | None = None
    location_type: Literal["current", "manual"] | None = None
    location_name: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    onboarding_completed: bool = False


class PatientLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class PatientOnboardingUpdate(BaseModel):
    preferred_language: str = Field(min_length=2, max_length=30)

    location_type: Literal["current", "manual"]
    location_name: str = Field(min_length=2, max_length=255)

    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    @field_validator("preferred_language", "location_name")
    @classmethod
    def validate_non_empty_text(cls, value):
        value = value.strip()

        if not value:
            raise ValueError("This field cannot be empty.")

        return value

    @model_validator(mode="after")
    def validate_location_coordinates(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError(
                "Latitude and longitude must be provided together."
            )

        if self.location_type == "current":
            if self.latitude is None or self.longitude is None:
                raise ValueError(
                    "GPS coordinates are required for current location."
                )

        return self


# ---------------- EMAIL OTP SCHEMAS ----------------

class OTPRequest(BaseModel):
    email: EmailStr
    purpose: Literal[
        "patient_registration",
        "doctor_registration",
        "patient_password_reset",
        "doctor_password_reset",
    ]


class OTPVerify(BaseModel):
    email: EmailStr
    purpose: Literal[
        "patient_registration",
        "doctor_registration",
        "patient_password_reset",
        "doctor_password_reset",
    ]
    otp: str = Field(pattern=r"^[0-9]{6}$")


class OTPVerifyResponse(BaseModel):
    verification_token: str
    message: str


class PasswordReset(BaseModel):
    email: EmailStr
    purpose: Literal[
        "patient_password_reset",
        "doctor_password_reset",
    ]
    verification_token: str = Field(min_length=32, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# ---------------- MEDICATION SCHEMAS ----------------

class MedicationCreate(BaseModel):
    medicine_name: str = Field(min_length=2, max_length=150)
    dosage: str = Field(min_length=1, max_length=100)
    frequency: str = Field(min_length=2, max_length=100)
    instructions: str | None = None
    start_date: str = Field(min_length=10, max_length=10)
    end_date: str | None = Field(default=None, max_length=10)

    @field_validator("start_date", "end_date")
    @classmethod
    def validate_medication_dates(cls, value):
        if value is None:
            return value

        try:
            parsed_date = datetime.strptime(value, "%Y-%m-%d")
        except ValueError:
            raise ValueError(
                "Date must be a valid calendar date in YYYY-MM-DD format"
            )

        if parsed_date.strftime("%Y-%m-%d") != value:
            raise ValueError(
                "Date must use YYYY-MM-DD format"
            )

        return value

    @model_validator(mode="after")
    def validate_date_order(self):
        if self.end_date and self.end_date < self.start_date:
            raise ValueError(
                "End date cannot be earlier than start date"
            )

        return self


class MedicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    medicine_name: str
    dosage: str
    frequency: str
    instructions: str | None
    start_date: str
    end_date: str | None
    created_at: datetime


class MedicationDoseCreate(BaseModel):
    status: Literal["taken", "missed"]
    scheduled_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=500)


class MedicationDoseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    medication_id: int
    patient_id: int
    status: Literal["taken", "missed"]
    scheduled_at: datetime | None
    recorded_at: datetime
    notes: str | None


# ---------------- DOCTOR SCHEMAS ----------------

class DoctorRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    specialization: str = Field(min_length=2, max_length=150)
    qualification: str = Field(min_length=2, max_length=150)
    hospital_name: str = Field(min_length=2, max_length=200)
    clinic_address: str | None = Field(default=None, max_length=300)
    location_name: str | None = Field(default=None, max_length=255)
    latitude: float | None = None
    longitude: float | None = None
    experience_years: int = Field(ge=0, le=70)
    phone: str | None = Field(default=None, max_length=20)
    verification_token: str = Field(min_length=32, max_length=128)


class DoctorLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class DoctorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    specialization: str
    qualification: str
    hospital_name: str
    experience_years: int
    clinic_address: str | None = None
    location_name: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    phone: str | None
    is_verified: bool
    created_at: datetime


# ---------------- ADMIN SCHEMAS ----------------

class AdminLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class AdminResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    is_active: bool
    created_at: datetime


# ---------------- ADMIN DOCTOR MANAGEMENT ----------------

class DoctorAdminResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    specialization: str
    qualification: str
    hospital_name: str
    experience_years: int
    clinic_address: str | None = None
    location_name: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    phone: str | None
    verification_status: Literal["pending", "approved", "rejected"]
    created_at: datetime


class DoctorVerificationUpdate(BaseModel):
    verification_status: Literal["approved", "rejected"]


# ---------------- PUBLIC DOCTOR SCHEMA ----------------

class DoctorPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    specialization: str
    qualification: str
    hospital_name: str
    experience_years: int
    clinic_address: str | None = None
    location_name: str | None = None
    latitude: float | None = None
    longitude: float | None = None


# ---------------- DOCTOR AVAILABILITY SCHEMAS ----------------

class DoctorAvailabilityCreate(BaseModel):
    day_of_week: int = Field(ge=0, le=6)
    start_time: str = Field(
        pattern=r"^([01]\d|2[0-3]):[0-5]\d$"
    )
    end_time: str = Field(
        pattern=r"^([01]\d|2[0-3]):[0-5]\d$"
    )
    slot_duration_minutes: int = Field(default=30, ge=10, le=120)


class DoctorAvailabilityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_id: int
    day_of_week: int
    start_time: time
    end_time: time
    slot_duration_minutes: int
    is_active: bool
    created_at: datetime


# ---------------- APPOINTMENT SCHEMAS ----------------

class AppointmentCreate(BaseModel):
    doctor_id: int = Field(gt=0)
    appointment_datetime: datetime
    reason: str = Field(min_length=5, max_length=1000)


class AppointmentReschedule(BaseModel):
    appointment_datetime: datetime


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    patient_name: str | None = None
    doctor_id: int
    appointment_datetime: datetime
    reason: str
    status: Literal[
        "pending",
        "accepted",
        "rejected",
        "completed",
        "cancelled",
    ]
    created_at: datetime


class AppointmentStatusUpdate(BaseModel):
    status: Literal["accepted", "rejected", "completed"]


# ---------------- CONSULTATION SCHEMAS ----------------

class ConsultationCreate(BaseModel):
    diagnosis: str = Field(min_length=2, max_length=2000)
    consultation_notes: str = Field(min_length=5, max_length=5000)
    treatment_plan: str = Field(min_length=5, max_length=5000)


class ConsultationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_id: int
    patient_id: int
    doctor_id: int
    diagnosis: str
    consultation_notes: str
    treatment_plan: str
    created_at: datetime


class PatientConsultationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_id: int
    doctor_id: int
    diagnosis: str
    consultation_notes: str
    treatment_plan: str
    created_at: datetime


# ---------------- CARE PLAN & CARE GAP SCHEMAS ----------------

class CarePlanActionCreate(BaseModel):
    action_type: Literal[
        "medication",
        "test",
        "follow_up",
        "other",
    ]

    title: str = Field(min_length=2, max_length=200)
    instructions: str | None = Field(default=None, max_length=3000)
    due_date: datetime | None = None


class CarePlanCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    summary: str | None = Field(default=None, max_length=5000)
    actions: list[CarePlanActionCreate] = Field(min_length=1, max_length=30)


class CarePlanActionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    care_plan_id: int
    action_type: str
    title: str
    instructions: str | None
    due_date: datetime | None
    status: Literal["pending", "completed", "missed"]
    care_gap_status: Literal["unresolved", "resolved"] | None = None
    doctor_response: str | None = None
    created_at: datetime
    completed_at: datetime | None


class CarePlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_id: int
    patient_id: int
    doctor_id: int
    title: str
    summary: str | None
    created_at: datetime


class PatientCarePlanResponse(CarePlanResponse):
    actions: list[CarePlanActionResponse]


class CareActionStatusUpdate(BaseModel):
    status: Literal["completed", "missed"]


class CareGapReportCreate(BaseModel):
    barrier: Literal[
        "cost",
        "distance",
        "availability",
        "forgot",
        "unclear_instructions",
        "other",
    ]

    patient_notes: str | None = Field(default=None, max_length=2000)


class CareGapResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action_id: int
    patient_id: int
    doctor_id: int
    barrier: str
    patient_notes: str | None
    suggestion: str
    doctor_response: str | None = None
    status: Literal["unresolved", "resolved"]
    created_at: datetime
    resolved_at: datetime | None


class CareGapResolveRequest(BaseModel):
    doctor_response: str = Field(
        min_length=5,
        max_length=2000,
    )


# ---------------- MEDICAL RECORD SCHEMAS ----------------

class MedicalRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    uploaded_by_role: Literal["patient", "doctor"]
    uploaded_by_doctor_id: int | None
    consultation_id: int | None
    title: str
    record_type: str
    description: str | None
    original_filename: str
    content_type: str
    file_size: int
    created_at: datetime


# ---------------- VIDEO SESSION SCHEMAS ----------------

class VideoSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_id: int
    patient_id: int
    doctor_id: int
    room_id: str
    status: Literal["scheduled", "active", "ended"]
    started_at: datetime | None
    ended_at: datetime | None
    created_at: datetime

class NotificationResponse(BaseModel):
    id: int
    appointment_id: int
    notification_type: str
    title: str
    message: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



# ---------------- AI HEALTH CHATBOT SCHEMAS ----------------

class HealthChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    external_consent: bool = False
    memory_enabled: bool = False
    reflect: bool = False


class HealthChatResponse(BaseModel):
    reply: str
    mode: str = "offline"
    memories: list[str] = Field(default_factory=list)
    retained: bool = False
    reflection: str | None = None
    memory_status: str = "disabled"
