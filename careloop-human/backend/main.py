
import jwt
import os
from backend.health_ai import health_chat
from dotenv import load_dotenv
from openai import OpenAI
import httpx
import math
from pathlib import Path
from uuid import uuid4
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import (
    File,
    Form,
    UploadFile,
    FastAPI,
    Depends,
    HTTPException,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import (
    HTTPBearer,
    HTTPAuthorizationCredentials,
)
from fastapi.responses import FileResponse

from sqlalchemy.orm import Session

from backend.database import Base, engine, get_db

from backend.auth import (
    hash_password,
    verify_password,
    create_access_token,
    SECRET_KEY,
    ALGORITHM,
)

from backend.models import Patient
from backend.otp_models import EmailOTPChallenge
from backend.email_service import send_otp_email

from backend.otp_service import (
    OTP_EXPIRY_MINUTES,
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_SECONDS,
    generate_otp,
    generate_verification_token,
    hash_otp,
    hash_verification_token,
    verify_otp_hash,
    verify_token_hash,
)

from backend.doctor_models import Doctor
from backend.admin_models import Admin
from backend.medication_models import Medication
from backend.medication_dose_models import MedicationDose
from backend.appointment_models import Appointment
from backend.availability_models import DoctorAvailability
from backend.consultation_models import Consultation
from backend.medical_record_models import MedicalRecord
from backend.video_session_models import VideoSession
from backend.notification_models import Notification

from backend.care_models import (
    CarePlan,
    CarePlanAction,
    CareGap,
)

from backend.schemas import (
    PatientRegister,
    PatientLogin,
    PatientResponse,
    PatientOnboardingUpdate,
    OTPRequest,
    OTPVerify,
    OTPVerifyResponse,
    PasswordReset,
    MedicationCreate,
    MedicationResponse,
    MedicationDoseCreate,
    MedicationDoseResponse,
    DoctorRegister,
    DoctorLogin,
    DoctorResponse,
    DoctorPublicResponse,
    DoctorAdminResponse,
    DoctorVerificationUpdate,
    AdminLogin,
    AdminResponse,
    DoctorAvailabilityCreate,
    DoctorAvailabilityResponse,
    AppointmentCreate,
    AppointmentReschedule,
    AppointmentResponse,
    AppointmentStatusUpdate,
    ConsultationCreate,
    ConsultationResponse,
    PatientConsultationResponse,
    CarePlanCreate,
    CarePlanResponse,
    PatientCarePlanResponse,
    CarePlanActionResponse,
    CareActionStatusUpdate,
    CareGapReportCreate,
    CareGapResolveRequest,
    MedicalRecordResponse,
    VideoSessionResponse,
    NotificationResponse,
    CareGapResponse,
    HealthChatRequest,
    HealthChatResponse,
)

# ---------------- OPENAI HEALTH CHATBOT CONFIGURATION ----------------

if os.getenv("CARELOOP_TEST_MODE", "0") != "1":
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

openai_client = (
    OpenAI(api_key=OPENAI_API_KEY)
    if OPENAI_API_KEY
    else None
)

# ---------------- LOCAL AI + HINDSIGHT CONFIGURATION ----------------

OLLAMA_CHAT_URL = os.getenv(
    "CARELOOP_OLLAMA_CHAT_URL",
    "http://127.0.0.1:11434/api/chat",
)

OLLAMA_MODEL = os.getenv(
    "CARELOOP_OLLAMA_MODEL",
    "qwen2.5:3b",
)

HINDSIGHT_BASE_URL = os.getenv(
    "CARELOOP_HINDSIGHT_URL",
    "http://127.0.0.1:8888",
)

AI_REQUEST_TIMEOUT = 120.0

# ---------------- APPLICATION INITIALIZATION ----------------

app = FastAPI(
    title="CARELOOP 360",
    description="AI-Powered Predictive Healthcare Continuity Platform",
    version="1.0.0",
)

Base.metadata.create_all(bind=engine)

with engine.begin() as connection:
    doctor_columns = {
        row[1]
        for row in connection.exec_driver_sql(
            "PRAGMA table_info(doctors)"
        ).fetchall()
    }

    if "clinic_address" not in doctor_columns:
        connection.exec_driver_sql(
            "ALTER TABLE doctors ADD COLUMN clinic_address VARCHAR(300)"
        )

    if "location_name" not in doctor_columns:
        connection.exec_driver_sql(
            "ALTER TABLE doctors ADD COLUMN location_name VARCHAR(255)"
        )

    if "latitude" not in doctor_columns:
        connection.exec_driver_sql(
            "ALTER TABLE doctors ADD COLUMN latitude FLOAT"
        )

    if "longitude" not in doctor_columns:
        connection.exec_driver_sql(
            "ALTER TABLE doctors ADD COLUMN longitude FLOAT"
        )


# ---------------- PRIVATE MEDICAL RECORD STORAGE ----------------

if os.getenv("CARELOOP_TEST_MODE", "0") == "1":
    from tempfile import TemporaryDirectory

    _TEST_MEDICAL_STORAGE = TemporaryDirectory(
        prefix="careloop-test-medical-"
    )

    MEDICAL_RECORD_STORAGE = Path(
        _TEST_MEDICAL_STORAGE.name
    )

else:
    MEDICAL_RECORD_STORAGE = (
        Path(__file__).resolve().parent.parent
        / "private_storage"
        / "medical_records"
    )

MEDICAL_RECORD_STORAGE.mkdir(
    parents=True,
    exist_ok=True,
)

MAX_MEDICAL_RECORD_SIZE = 10 * 1024 * 1024

ALLOWED_MEDICAL_RECORD_TYPES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


# ---------------- CORS CONFIGURATION ----------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()


# ---------------- AUTHENTICATION ----------------

def get_token_payload(
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )

        if not payload.get("sub") or not payload.get("role"):
            raise ValueError("Missing token information")

        return payload

    except (
        jwt.InvalidTokenError,
        KeyError,
        TypeError,
        ValueError,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ---------------- PATIENT AUTHORIZATION ----------------

def get_current_patient(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    if payload["role"] != "patient":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient access required",
        )

    try:
        patient_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid patient token",
        )

    patient = db.query(Patient).filter(
        Patient.id == patient_id
    ).first()

    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )

    return patient


# ---------------- DOCTOR AUTHORIZATION ----------------

def get_current_doctor(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    if payload["role"] != "doctor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor access required",
        )

    try:
        doctor_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid doctor token",
        )

    doctor = db.query(Doctor).filter(
        Doctor.id == doctor_id
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found",
        )

    if not doctor.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is waiting for admin verification",
        )

    return doctor


# ---------------- ADMIN AUTHORIZATION ----------------

def get_current_admin(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    if payload["role"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )

    try:
        admin_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin token",
        )

    admin = db.query(Admin).filter(
        Admin.id == admin_id
    ).first()

    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found",
        )

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin account is inactive",
        )

    return admin


# ---------------- GENERAL ROUTES ----------------

@app.get("/")
def home():
    return {
        "project": "CARELOOP 360",
        "message": "Welcome to CARELOOP 360",
        "status": "Backend is running successfully",
    }


@app.get("/health")
def health_check():
    return {
        "project": "CARELOOP 360",
        "status": "healthy",
    }


# ---------------- EMAIL OTP VERIFICATION ----------------

@app.post("/auth/otp/request")
def request_email_otp(
    request: OTPRequest,
    db: Session = Depends(get_db),
):
    email = str(request.email).strip().lower()
    purpose = request.purpose
    now = datetime.now(timezone.utc)

    patient = db.query(Patient).filter(
        Patient.email == email
    ).first()

    doctor = db.query(Doctor).filter(
        Doctor.email == email
    ).first()

    if purpose == "patient_registration":
        if patient or doctor:
            return {
                "message": (
                    "If the email can be used for this request, "
                    "a verification code has been sent."
                )
            }

    elif purpose == "doctor_registration":
        if patient or doctor:
            return {
                "message": (
                    "If the email can be used for this request, "
                    "a verification code has been sent."
                )
            }

    elif purpose == "patient_password_reset":
        if not patient:
            return {
                "message": (
                    "If the email can be used for this request, "
                    "a verification code has been sent."
                )
            }

    elif purpose == "doctor_password_reset":
        if not doctor:
            return {
                "message": (
                    "If the email can be used for this request, "
                    "a verification code has been sent."
                )
            }

    latest_challenge = (
        db.query(EmailOTPChallenge)
        .filter(
            EmailOTPChallenge.email == email,
            EmailOTPChallenge.purpose == purpose,
            EmailOTPChallenge.consumed_at.is_(None),
        )
        .order_by(EmailOTPChallenge.created_at.desc())
        .first()
    )

    if latest_challenge:
        created_at = latest_challenge.created_at

        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)

        elapsed = (now - created_at).total_seconds()

        if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Please wait before requesting another OTP.",
            )

    otp = generate_otp()

    challenge = EmailOTPChallenge(
        email=email,
        purpose=purpose,
        otp_hash=hash_otp(email, purpose, otp),
        expires_at=now + timedelta(minutes=OTP_EXPIRY_MINUTES),
        attempts=0,
    )

    try:
        send_otp_email(email, otp, purpose)

        db.query(EmailOTPChallenge).filter(
            EmailOTPChallenge.email == email,
            EmailOTPChallenge.purpose == purpose,
            EmailOTPChallenge.consumed_at.is_(None),
        ).update(
            {"consumed_at": now},
            synchronize_session=False,
        )

        db.add(challenge)
        db.commit()

    except Exception as exc:
        print(
            f"OTP request failed: {type(exc).__name__}: {exc}"
        )
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to send verification email. Please try again later.",
        )

    return {
        "message": (
            "If the email can be used for this request, "
            "a verification code has been sent."
        )
    }


@app.post(
    "/auth/otp/verify",
    response_model=OTPVerifyResponse,
)
def verify_email_otp(
    request: OTPVerify,
    db: Session = Depends(get_db),
):
    email = str(request.email).strip().lower()
    purpose = request.purpose
    now = datetime.now(timezone.utc)

    challenge = (
        db.query(EmailOTPChallenge)
        .filter(
            EmailOTPChallenge.email == email,
            EmailOTPChallenge.purpose == purpose,
            EmailOTPChallenge.consumed_at.is_(None),
            EmailOTPChallenge.verified_at.is_(None),
        )
        .order_by(EmailOTPChallenge.created_at.desc())
        .first()
    )

    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP verification request was found.",
        )

    expires_at = challenge.expires_at

    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if now >= expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP has expired. Please request a new code.",
        )

    if challenge.attempts >= OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect attempts. Please request a new OTP.",
        )

    if not verify_otp_hash(
        email,
        purpose,
        request.otp,
        challenge.otp_hash,
    ):
        challenge.attempts += 1
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification code.",
        )

    verification_token = generate_verification_token()

    challenge.verified_at = now
    challenge.verification_token_hash = (
        hash_verification_token(verification_token)
    )

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not complete email verification.",
        )

    return OTPVerifyResponse(
        verification_token=verification_token,
        message="Email verified successfully.",
    )


def consume_registration_verification(
    email: str,
    verification_token: str,
    purpose: str,
    db: Session,
):
    normalized_email = email.strip().lower()
    now = datetime.now(timezone.utc)

    challenge = (
        db.query(EmailOTPChallenge)
        .filter(
            EmailOTPChallenge.email == normalized_email,
            EmailOTPChallenge.purpose == purpose,
            EmailOTPChallenge.verified_at.is_not(None),
            EmailOTPChallenge.consumed_at.is_(None),
            EmailOTPChallenge.verification_token_hash.is_not(None),
        )
        .order_by(EmailOTPChallenge.created_at.desc())
        .first()
    )

    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify your email before registering.",
        )

    expires_at = challenge.expires_at

    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if now >= expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email verification has expired. Please verify again.",
        )

    if not verify_token_hash(
        verification_token,
        challenge.verification_token_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email verification token.",
        )

    challenge.consumed_at = now
    return challenge


# ---------------- FORGOT PASSWORD / PASSWORD RESET ----------------

@app.post("/auth/password-reset")
def reset_account_password(
    request: PasswordReset,
    db: Session = Depends(get_db),
):
    email = str(request.email).strip().lower()
    purpose = request.purpose
    now = datetime.now(timezone.utc)

    if purpose == "patient_password_reset":
        account = db.query(Patient).filter(
            Patient.email == email
        ).first()

    elif purpose == "doctor_password_reset":
        account = db.query(Doctor).filter(
            Doctor.email == email
        ).first()

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset request.",
        )

    if not account:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset request.",
        )

    challenge = (
        db.query(EmailOTPChallenge)
        .filter(
            EmailOTPChallenge.email == email,
            EmailOTPChallenge.purpose == purpose,
            EmailOTPChallenge.verified_at.is_not(None),
            EmailOTPChallenge.consumed_at.is_(None),
            EmailOTPChallenge.verification_token_hash.is_not(None),
        )
        .order_by(EmailOTPChallenge.created_at.desc())
        .first()
    )

    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify your email before resetting your password.",
        )

    expires_at = challenge.expires_at

    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if now >= expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset verification has expired. Request a new OTP.",
        )

    if not verify_token_hash(
        request.verification_token,
        challenge.verification_token_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset verification token.",
        )

    account.hashed_password = hash_password(request.new_password)
    challenge.consumed_at = now

    try:
        db.commit()

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not reset your password. Please try again.",
        )

    return {
        "message": "Password has been reset successfully."
    }


# ---------------- PATIENT ROUTES ----------------

@app.post(
    "/register",
    response_model=PatientResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_patient(
    patient: PatientRegister,
    db: Session = Depends(get_db),
):
    normalized_email = str(patient.email).strip().lower()

    existing_patient = db.query(Patient).filter(
        Patient.email == normalized_email
    ).first()

    existing_doctor = db.query(Doctor).filter(
        Doctor.email == normalized_email
    ).first()

    if existing_patient or existing_doctor:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    new_patient = Patient(
        full_name=patient.full_name,
        email=normalized_email,
        hashed_password=hash_password(patient.password),
    )

    try:
        consume_registration_verification(
            email=normalized_email,
            verification_token=patient.verification_token,
            purpose="patient_registration",
            db=db,
        )

        db.add(new_patient)
        db.commit()
        db.refresh(new_patient)

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Patient registration failed",
        )

    return new_patient


@app.post("/login")
def login_patient(
    patient: PatientLogin,
    db: Session = Depends(get_db),
):
    normalized_email = str(patient.email).strip().lower()

    existing_patient = db.query(Patient).filter(
        Patient.email == normalized_email
    ).first()

    if not existing_patient or not verify_password(
        patient.password,
        existing_patient.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        str(existing_patient.id),
        role="patient",
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }


@app.get(
    "/patients/me",
    response_model=PatientResponse,
)
def get_patient_profile(
    current_patient: Patient = Depends(get_current_patient),
):
    return current_patient
@app.put(
    "/patients/me/onboarding",
    response_model=PatientResponse,
)
def update_patient_onboarding(
    onboarding_data: PatientOnboardingUpdate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    current_patient.preferred_language = onboarding_data.preferred_language
    current_patient.location_type = onboarding_data.location_type
    current_patient.location_name = onboarding_data.location_name
    current_patient.latitude = onboarding_data.latitude
    current_patient.longitude = onboarding_data.longitude
    current_patient.onboarding_completed = True

    db.commit()
    db.refresh(current_patient)

    return current_patient


# ---------------- LOCATION SEARCH AND SUGGESTIONS ----------------

@app.get("/locations/search")
async def search_locations(q: str):
    search_text = q.strip()

    is_pin_code = (
        len(search_text) == 6 and search_text.isdigit()
    )

    if len(search_text) < 3 and not is_pin_code:
        return []

    params = {
        "format": "jsonv2",
        "addressdetails": 1,
        "limit": 5,
        "countrycodes": "in",
    }

    if is_pin_code:
        params["postalcode"] = search_text
    else:
        params["q"] = f"{search_text}, India"

    try:
        async with httpx.AsyncClient(
            timeout=15,
            headers={"User-Agent": "CARELOOP360/1.0"},
        ) as client:
            response = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params=params,
            )
            response.raise_for_status()

            results = response.json()

        return [
            {
                "location_name": item.get("display_name", ""),
                "latitude": float(item["lat"]),
                "longitude": float(item["lon"]),
                "address": item.get("address", {}),
            }
            for item in results
        ]

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Location search is temporarily unavailable. Please try again.",
        )


# ---------------- NEARBY HEALTHCARE SERVICES ----------------

@app.get("/patients/me/nearby-services")
async def get_patient_nearby_services(
    category: str,
    current_patient: Patient = Depends(get_current_patient),
):
    category_filters = {
        "hospitals": [
            ("amenity", "hospital"),
            ("healthcare", "hospital"),
        ],
        "clinics": [
            ("amenity", "clinic"),
            ("amenity", "doctors"),
            ("healthcare", "clinic"),
            ("healthcare", "doctor"),
            ("healthcare", "centre"),
        ],
        "labs": [
            ("healthcare", "laboratory"),
            ("healthcare", "diagnostic_laboratory"),
            ("healthcare", "diagnostic_centre"),
        ],
        "medical_shops": [
            ("amenity", "pharmacy"),
            ("healthcare", "pharmacy"),
        ],
                     "xray_scans": [
            ("healthcare", "diagnostic_radiology"),
            ("healthcare", "diagnostic_imaging"),
            ("healthcare", "radiology"),
            ("healthcare", "imaging"),
            ("healthcare", "medical_imaging"),
        ],
    }
    if category not in category_filters:
        raise HTTPException(
            status_code=400,
            detail="Invalid healthcare category.",
        )

    radius = 10000

    latitude = current_patient.latitude
    longitude = current_patient.longitude

    try:
        async with httpx.AsyncClient(
            timeout=30,
            headers={"User-Agent": "CARELOOP360/1.0"},
        ) as client:

            # Resolve manually entered city or PIN code.
            if latitude is None or longitude is None:

                if not current_patient.location_name:
                    raise HTTPException(
                        status_code=400,
                        detail="Please save your location first.",
                    )

                if current_patient.location_name == "Current location":
                    raise HTTPException(
                        status_code=400,
                        detail="Please update your current location.",
                    )

                geocode_response = await client.get(
                    "https://nominatim.openstreetmap.org/search",
                    params={
                        "q": current_patient.location_name,
                        "format": "jsonv2",
                        "limit": 1,
                    },
                )

                geocode_response.raise_for_status()
                geocode_data = geocode_response.json()

                if not geocode_data:
                    raise HTTPException(
                        status_code=404,
                        detail="Unable to find the saved location.",
                    )

                latitude = float(geocode_data[0]["lat"])
                longitude = float(geocode_data[0]["lon"])

            # Build category-specific OpenStreetMap search.
            filters = []

            for key, value in category_filters[category]:
                filters.extend([
                    f'node["{key}"="{value}"]'
                    f'(around:{radius},{latitude},{longitude});',

                    f'way["{key}"="{value}"]'
                    f'(around:{radius},{latitude},{longitude});',

                    f'relation["{key}"="{value}"]'
                    f'(around:{radius},{latitude},{longitude});',
                ])


            overpass_query = (
                "[out:json][timeout:25];("
                + "".join(filters)
                + ");out center tags;"
            )

          
            # Try multiple Overpass servers if one is unavailable.
            overpass_servers = [
                "https://ovp.dresel.systems/api-as/interpreter",
                "https://overpass.private.coffee/api/interpreter",
                "https://overpass-api.de/api/interpreter",
            ]

            places_data = None
            last_overpass_error = None

            for overpass_url in overpass_servers:
                try:
                    places_response = await client.post(
                        overpass_url,
                        data={"data": overpass_query},
                        timeout=35,
                    )

                    places_response.raise_for_status()
                    places_data = places_response.json()
                    break

                except (httpx.HTTPError, ValueError) as exc:
                    last_overpass_error = exc
                    print(
                        "OVERPASS SERVER FAILED:",
                        overpass_url,
                        repr(exc),
                    )

            if places_data is None:
                raise last_overpass_error

    except HTTPException:
        raise

    except httpx.HTTPError as exc:
        print("NEARBY SEARCH ERROR:", repr(exc))
        raise HTTPException(
            status_code=502,
            detail="Nearby healthcare search is temporarily unavailable. Please try again.",
        )

    results = []
    for place in places_data.get("elements", []):
        tags = place.get("tags", {})
        name = tags.get("name") or tags.get("name:en")
        if category == "medical_shops" and name and "testing center" in name.lower():
            continue
        if name and name.strip().lower() == "forest":
            continue

        place_latitude = place.get("lat")
        place_longitude = place.get("lon")

        if place_latitude is None:
            center = place.get("center", {})
            place_latitude = center.get("lat")
            place_longitude = center.get("lon")

        if not name or place_latitude is None or place_longitude is None:
            continue
        # Ignore places that are clearly not healthcare facilities.
        if any(key in tags for key in ("landuse", "leisure", "natural")):
            continue
        place_latitude = float(place_latitude)
        place_longitude = float(place_longitude)

        # Calculate distance using the Haversine formula.
        lat1 = math.radians(float(latitude))
        lon1 = math.radians(float(longitude))
        lat2 = math.radians(place_latitude)
        lon2 = math.radians(place_longitude)

        dlat = lat2 - lat1
        dlon = lon2 - lon1

        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(lat1)
            * math.cos(lat2)
            * math.sin(dlon / 2) ** 2
        )

        distance = 6371 * 2 * math.atan2(
            math.sqrt(a),
            math.sqrt(1 - a),
        )

        address = (
            tags.get("addr:full")
            or ", ".join(
                filter(
                    None,
                    [
                        tags.get("addr:housenumber"),
                        tags.get("addr:street"),
                        tags.get("addr:suburb"),
                        tags.get("addr:city"),
                    ],
                )
            )
            or current_patient.location_name
        )

        results.append({
            "name": name,
            "address": address,
            "phone": tags.get("phone") or tags.get("contact:phone"),
            "website": tags.get("website") or tags.get("contact:website"),
            "distance_km": round(distance, 2),
            "latitude": place_latitude,
            "longitude": place_longitude,
        })

    results.sort(key=lambda item: item["distance_km"])

    return {
        "category": category,
        "location": current_patient.location_name,
        "search_radius_km": radius / 1000,
        "total_results": len(results),
        "results": results[:50],
    }

# ---------------- NEARBY APPROVED DOCTORS ----------------

@app.get("/patients/me/nearby-doctors")
def get_patient_nearby_doctors(
    radius_km: float = 25,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    if not 1 <= radius_km <= 100:
        raise HTTPException(
            status_code=400,
            detail="Search radius must be between 1 and 100 km.",
        )

    latitude = current_patient.latitude
    longitude = current_patient.longitude

    if latitude is None or longitude is None:
        raise HTTPException(
            status_code=400,
            detail="Please save your location with coordinates first.",
        )

    doctors = db.query(Doctor).filter(
        Doctor.verification_status == "approved",
        Doctor.latitude.isnot(None),
        Doctor.longitude.isnot(None),
    ).all()

    results = []

    for doctor in doctors:
        lat1 = math.radians(float(latitude))
        lon1 = math.radians(float(longitude))
        lat2 = math.radians(float(doctor.latitude))
        lon2 = math.radians(float(doctor.longitude))

        dlat = lat2 - lat1
        dlon = lon2 - lon1

        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(lat1)
            * math.cos(lat2)
            * math.sin(dlon / 2) ** 2
        )

        distance = 6371 * 2 * math.atan2(
            math.sqrt(a),
            math.sqrt(1 - a),
        )

        if distance > radius_km:
            continue

        results.append({
            "doctor_id": doctor.id,
            "doctor_name": doctor.full_name,
            "specialization": doctor.specialization,
            "qualification": doctor.qualification,
            "experience_years": doctor.experience_years,
            "hospital_name": doctor.hospital_name,
            "clinic_address": doctor.clinic_address,
            "location_name": doctor.location_name,
            "distance_km": round(distance, 2),
            "latitude": doctor.latitude,
            "longitude": doctor.longitude,
        })

    results.sort(key=lambda item: item["distance_km"])

    return {
        "patient_location": current_patient.location_name,
        "search_radius_km": radius_km,
        "total_results": len(results),
        "doctors": results,
    }


# ---------------- MEDICATION ROUTES ----------------

@app.post(
    "/medications",
    response_model=MedicationResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_medication(
    medication: MedicationCreate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    new_medication = Medication(
        patient_id=current_patient.id,
        medicine_name=medication.medicine_name,
        dosage=medication.dosage,
        frequency=medication.frequency,
        instructions=medication.instructions,
        start_date=medication.start_date,
        end_date=medication.end_date,
    )

    try:
        db.add(new_medication)
        db.commit()
        db.refresh(new_medication)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Medication could not be saved",
        )

    return new_medication


@app.get(
    "/medications",
    response_model=list[MedicationResponse],
)
def get_medications(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return db.query(Medication).filter(
        Medication.patient_id == current_patient.id
    ).order_by(Medication.id.desc()).all()


# ---------------- MEDICATION DOSE TRACKING ROUTES ----------------

@app.post(
    "/medications/{medication_id}/doses",
    response_model=MedicationDoseResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_medication_dose(
    medication_id: int,
    dose: MedicationDoseCreate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    medication = db.query(Medication).filter(
        Medication.id == medication_id,
        Medication.patient_id == current_patient.id,
    ).first()

    if not medication:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medication not found",
        )

    new_dose = MedicationDose(
        medication_id=medication.id,
        patient_id=current_patient.id,
        status=dose.status,
        scheduled_at=dose.scheduled_at,
        notes=dose.notes,
    )

    try:
        db.add(new_dose)
        db.commit()
        db.refresh(new_dose)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Medication dose could not be recorded",
        )

    return new_dose


@app.get(
    "/medications/{medication_id}/doses",
    response_model=list[MedicationDoseResponse],
)
def get_medication_dose_history(
    medication_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    medication = db.query(Medication).filter(
        Medication.id == medication_id,
        Medication.patient_id == current_patient.id,
    ).first()

    if not medication:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medication not found",
        )

    return db.query(MedicationDose).filter(
        MedicationDose.medication_id == medication.id,
        MedicationDose.patient_id == current_patient.id,
    ).order_by(MedicationDose.recorded_at.desc()).all()


# ---------------- DOCTOR ROUTES ----------------

@app.post(
    "/doctors/register",
    response_model=DoctorResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_doctor(
    doctor: DoctorRegister,
    db: Session = Depends(get_db),
):
    normalized_email = str(doctor.email).strip().lower()

    normalized_phone = (
        doctor.phone.strip()
        if doctor.phone and doctor.phone.strip()
        else None
    )

    existing_patient = db.query(Patient).filter(
        Patient.email == normalized_email
    ).first()

    existing_doctor = db.query(Doctor).filter(
        Doctor.email == normalized_email
    ).first()

    if existing_patient or existing_doctor:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    if normalized_phone:
        existing_phone = db.query(Doctor).filter(
            Doctor.phone == normalized_phone
        ).first()

        if existing_phone:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Phone number is already registered",
            )

    new_doctor = Doctor(
        full_name=doctor.full_name,
        email=normalized_email,
        hashed_password=hash_password(doctor.password),
        specialization=doctor.specialization,
        qualification=doctor.qualification,
        hospital_name=doctor.hospital_name,
        experience_years=doctor.experience_years,
        clinic_address=doctor.clinic_address,
        location_name=doctor.location_name,
        latitude=doctor.latitude,
        longitude=doctor.longitude,
        phone=normalized_phone,
        is_verified=False,
    )

    try:
        consume_registration_verification(
            email=normalized_email,
            verification_token=doctor.verification_token,
            purpose="doctor_registration",
            db=db,
        )

        db.add(new_doctor)
        db.commit()
        db.refresh(new_doctor)

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Doctor registration failed",
        )

    return new_doctor


@app.post("/doctors/login")
def login_doctor(
    doctor: DoctorLogin,
    db: Session = Depends(get_db),
):
    normalized_email = str(doctor.email).strip().lower()

    existing_doctor = db.query(Doctor).filter(
        Doctor.email == normalized_email
    ).first()

    if not existing_doctor or not verify_password(
        doctor.password,
        existing_doctor.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        str(existing_doctor.id),
        role="doctor",
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "is_verified": existing_doctor.is_verified,
        "verification_status": existing_doctor.verification_status,
    }


@app.get(
    "/doctors/me",
    response_model=DoctorResponse,
)
def get_doctor_profile(
    current_doctor: Doctor = Depends(get_current_doctor),
):
    return current_doctor

# ---------------- UPDATE DOCTOR CLINIC LOCATION ----------------

@app.put("/doctors/me/location")
def update_doctor_location(
    clinic_address: str,
    location_name: str,
    latitude: float,
    longitude: float,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    if not (-90 <= latitude <= 90):
        raise HTTPException(
            status_code=400,
            detail="Invalid latitude.",
        )

    if not (-180 <= longitude <= 180):
        raise HTTPException(
            status_code=400,
            detail="Invalid longitude.",
        )

    current_doctor.clinic_address = clinic_address.strip()
    current_doctor.location_name = location_name.strip()
    current_doctor.latitude = latitude
    current_doctor.longitude = longitude

    db.commit()
    db.refresh(current_doctor)

    return {
        "message": "Clinic location updated successfully.",
        "location_name": current_doctor.location_name,
        "clinic_address": current_doctor.clinic_address,
    }


# ---------------- PUBLIC APPROVED DOCTOR LIST ----------------

@app.get(
    "/doctors",
    response_model=list[DoctorPublicResponse],
)
def get_approved_doctors(
    db: Session = Depends(get_db),
):
    return db.query(Doctor).filter(
        Doctor.verification_status == "approved"
    ).order_by(
        Doctor.full_name.asc()
    ).all()


# ---------------- PUBLIC DOCTOR AVAILABILITY ----------------

@app.get(
    "/doctors/{doctor_id}/availability",
    response_model=list[DoctorAvailabilityResponse],
)
def get_doctor_availability(
    doctor_id: int,
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(
        Doctor.id == doctor_id,
        Doctor.verification_status == "approved",
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approved doctor not found",
        )

    return db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == doctor_id,
        DoctorAvailability.is_active == True,
    ).order_by(
        DoctorAvailability.day_of_week.asc(),
        DoctorAvailability.start_time.asc(),
    ).all()


@app.get("/doctors/verification-status")
def doctor_verification_status(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    if payload["role"] != "doctor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor access required",
        )

    try:
        doctor_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid doctor token",
        )

    doctor = db.query(Doctor).filter(
        Doctor.id == doctor_id
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found",
        )

    messages = {
        "pending": "Your account is waiting for admin verification",
        "approved": "Your doctor account has been approved",
        "rejected": "Your doctor account has been rejected",
    }

    return {
        "doctor_id": doctor.id,
        "is_verified": doctor.is_verified,
        "verification_status": doctor.verification_status,
        "message": messages.get(
            doctor.verification_status,
            "Unknown verification status",
        ),
    }


# ---------------- ADMIN ROUTES ----------------

@app.post("/admin/login")
def login_admin(
    admin: AdminLogin,
    db: Session = Depends(get_db),
):
    existing_admin = db.query(Admin).filter(
        Admin.email == str(admin.email).strip().lower()
    ).first()

    if not existing_admin or not verify_password(
        admin.password,
        existing_admin.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not existing_admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin account is inactive",
        )

    access_token = create_access_token(
        str(existing_admin.id),
        role="admin",
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }


@app.get(
    "/admin/me",
    response_model=AdminResponse,
)
def get_admin_profile(
    current_admin: Admin = Depends(get_current_admin),
):
    return current_admin


# ---------------- ADMIN DOCTOR MANAGEMENT ----------------

@app.get(
    "/admin/doctors",
    response_model=list[DoctorAdminResponse],
)
def get_all_doctors(
    current_admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return db.query(Doctor).order_by(
        Doctor.id.desc()
    ).all()


@app.patch(
    "/admin/doctors/{doctor_id}/verification",
    response_model=DoctorAdminResponse,
)
def update_doctor_verification(
    doctor_id: int,
    verification: DoctorVerificationUpdate,
    current_admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(
        Doctor.id == doctor_id
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found",
        )

    doctor.verification_status = verification.verification_status

    try:
        db.commit()
        db.refresh(doctor)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Doctor verification update failed",
        )

    return doctor


@app.get(
    "/doctors/availability",
    response_model=list[DoctorAvailabilityResponse],
)
def get_my_doctor_availability(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    return db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == current_doctor.id
    ).order_by(
        DoctorAvailability.day_of_week.asc(),
        DoctorAvailability.start_time.asc(),
    ).all()


# ---------------- DOCTOR AVAILABILITY MANAGEMENT ----------------

@app.post(
    "/doctors/availability",
    response_model=DoctorAvailabilityResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_doctor_availability(
    availability: DoctorAvailabilityCreate,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    start_time = time.fromisoformat(availability.start_time)
    end_time = time.fromisoformat(availability.end_time)

    if end_time <= start_time:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End time must be later than start time",
        )

    existing_schedule = db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == current_doctor.id,
        DoctorAvailability.day_of_week == availability.day_of_week,
        DoctorAvailability.is_active == True,
    ).all()

    for schedule in existing_schedule:
        if (
            start_time < schedule.end_time
            and end_time > schedule.start_time
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This schedule overlaps with an existing availability",
            )

    new_availability = DoctorAvailability(
        doctor_id=current_doctor.id,
        day_of_week=availability.day_of_week,
        start_time=start_time,
        end_time=end_time,
        slot_duration_minutes=availability.slot_duration_minutes,
        is_active=True,
    )

    try:
        db.add(new_availability)
        db.commit()
        db.refresh(new_availability)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save doctor availability",
        )

    return new_availability


@app.delete(
    "/doctors/availability/{availability_id}",
    response_model=DoctorAvailabilityResponse,
)
def deactivate_doctor_availability(
    availability_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    availability = db.query(DoctorAvailability).filter(
        DoctorAvailability.id == availability_id,
        DoctorAvailability.doctor_id == current_doctor.id,
    ).first()

    if not availability:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Availability schedule not found",
        )

    if not availability.is_active:
        return availability

    try:
        availability.is_active = False
        db.commit()
        db.refresh(availability)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not deactivate doctor availability",
        )

    return availability


# ---------------- PATIENT APPOINTMENT BOOKING ----------------

@app.post(
    "/appointments",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_appointment(
    appointment: AppointmentCreate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    india_timezone = ZoneInfo("Asia/Kolkata")
    requested_datetime = appointment.appointment_datetime

    if requested_datetime.tzinfo is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointment date and time must include a timezone",
        )

    local_datetime = requested_datetime.astimezone(india_timezone)

    if local_datetime <= datetime.now(india_timezone):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointment must be scheduled in the future",
        )

    doctor = db.query(Doctor).filter(
        Doctor.id == appointment.doctor_id,
        Doctor.verification_status == "approved",
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approved doctor not found",
        )

    appointment_time = local_datetime.time().replace(tzinfo=None)

    availability = db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == doctor.id,
        DoctorAvailability.day_of_week == local_datetime.weekday(),
        DoctorAvailability.is_active == True,
        DoctorAvailability.start_time <= appointment_time,
        DoctorAvailability.end_time > appointment_time,
    ).first()

    if not availability:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Doctor is not available at this date and time",
        )

    elapsed_minutes = (
        appointment_time.hour * 60
        + appointment_time.minute
        - (
            availability.start_time.hour * 60
            + availability.start_time.minute
        )
    )

    if (
        local_datetime.second != 0
        or local_datetime.microsecond != 0
        or elapsed_minutes % availability.slot_duration_minutes != 0
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a valid appointment slot",
        )

    stored_datetime = local_datetime.replace(tzinfo=None)

    existing_appointment = db.query(Appointment).filter(
        Appointment.doctor_id == doctor.id,
        Appointment.appointment_datetime == stored_datetime,
        Appointment.status.in_(["pending", "accepted", "completed"]),
    ).first()

    if existing_appointment:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This appointment slot is already booked",
        )

    new_appointment = Appointment(
        patient_id=current_patient.id,
        doctor_id=doctor.id,
        appointment_datetime=stored_datetime,
        reason=appointment.reason,
        status="pending",
    )
    try:
        db.add(new_appointment)
        db.flush()

        doctor_notification = Notification(
            doctor_id=doctor.id,
            appointment_id=new_appointment.id,
            notification_type="appointment_requested",
            title="New Appointment Request",
            message="A patient has submitted a new appointment request.",
        )

        db.add(doctor_notification)
        db.commit()
        db.refresh(new_appointment)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Appointment booking failed",
        )
    return new_appointment

# ---------------- PATIENT APPOINTMENT HISTORY ----------------

@app.get(
    "/appointments/mine",
    response_model=list[AppointmentResponse],
)
def get_my_appointments(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return db.query(Appointment).filter(
        Appointment.patient_id == current_patient.id
    ).order_by(
        Appointment.appointment_datetime.desc()
    ).all()


# ---------------- PATIENT APPOINTMENT CANCELLATION ----------------

@app.patch(
    "/appointments/{appointment_id}/cancel",
    response_model=AppointmentResponse,
)
def cancel_my_appointment(
    appointment_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.patient_id == current_patient.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status not in ["pending", "accepted"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only pending or accepted appointments can be cancelled",
        )

    appointment.status = "cancelled"

    try:
        db.commit()
        db.refresh(appointment)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Appointment cancellation failed",
        )

    return appointment


# ---------------- PATIENT APPOINTMENT RESCHEDULING ----------------

@app.patch(
    "/appointments/{appointment_id}/reschedule",
    response_model=AppointmentResponse,
)
def reschedule_my_appointment(
    appointment_id: int,
    update: AppointmentReschedule,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    india_timezone = ZoneInfo("Asia/Kolkata")

    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.patient_id == current_patient.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status not in ["pending", "accepted"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only pending or accepted appointments can be rescheduled",
        )

    requested_datetime = update.appointment_datetime

    if requested_datetime.tzinfo is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointment date and time must include a timezone",
        )

    local_datetime = requested_datetime.astimezone(india_timezone)

    if local_datetime <= datetime.now(india_timezone):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointment must be scheduled in the future",
        )

    stored_datetime = local_datetime.replace(tzinfo=None)

    if stored_datetime == appointment.appointment_datetime:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choose a different appointment time",
        )

    doctor = db.query(Doctor).filter(
        Doctor.id == appointment.doctor_id,
        Doctor.verification_status == "approved",
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approved doctor not found",
        )

    appointment_time = local_datetime.time().replace(tzinfo=None)

    availability = db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == doctor.id,
        DoctorAvailability.day_of_week == local_datetime.weekday(),
        DoctorAvailability.is_active == True,
        DoctorAvailability.start_time <= appointment_time,
        DoctorAvailability.end_time > appointment_time,
    ).first()

    if not availability:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Doctor is not available at this date and time",
        )

    elapsed_minutes = (
        appointment_time.hour * 60
        + appointment_time.minute
        - (
            availability.start_time.hour * 60
            + availability.start_time.minute
        )
    )

    if (
        local_datetime.second != 0
        or local_datetime.microsecond != 0
        or elapsed_minutes % availability.slot_duration_minutes != 0
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a valid appointment slot",
        )

    existing_appointment = db.query(Appointment).filter(
        Appointment.doctor_id == doctor.id,
        Appointment.id != appointment.id,
        Appointment.appointment_datetime == stored_datetime,
        Appointment.status.in_(["pending", "accepted", "completed"]),
    ).first()

    if existing_appointment:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This appointment slot is already booked",
        )

    appointment.appointment_datetime = stored_datetime

    try:
        db.commit()
        db.refresh(appointment)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Appointment rescheduling failed",
        )

    return appointment


# ---------------- DOCTOR APPOINTMENT DASHBOARD ----------------

@app.get(
    "/doctors/appointments",
    response_model=list[AppointmentResponse],
)

def get_doctor_appointments(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appointments = db.query(Appointment).filter(
        Appointment.doctor_id == current_doctor.id
    ).order_by(
        Appointment.appointment_datetime.asc()
    ).all()

    results = []

    for appointment in appointments:
        patient = db.query(Patient).filter(
            Patient.id == appointment.patient_id
        ).first()

        results.append({
            "id": appointment.id,
            "patient_id": appointment.patient_id,
            "patient_name": patient.full_name if patient else "Unknown Patient",
            "doctor_id": appointment.doctor_id,
            "appointment_datetime": appointment.appointment_datetime,
            "reason": appointment.reason,
            "status": appointment.status,
            "created_at": appointment.created_at,
        })

    return results

    
# ---------------- NOTIFICATION MANAGEMENT ----------------

@app.get(
    "/patients/me/notifications",
    response_model=list[NotificationResponse],
)
def get_patient_notifications(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return db.query(Notification).filter(
        Notification.patient_id == current_patient.id
    ).order_by(
        Notification.created_at.desc()
    ).all()


@app.get(
    "/doctors/me/notifications",
    response_model=list[NotificationResponse],
)
def get_doctor_notifications(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    return db.query(Notification).filter(
        Notification.doctor_id == current_doctor.id
    ).order_by(
        Notification.created_at.desc()
    ).all()

@app.patch("/patients/me/notifications/{notification_id}/read")
def mark_patient_notification_read(
    notification_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.patient_id == current_patient.id,
    ).first()

    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    notification.is_read = True
    db.commit()

    return {"message": "Notification marked as read"}


@app.patch("/doctors/me/notifications/{notification_id}/read")
def mark_doctor_notification_read(
    notification_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.doctor_id == current_doctor.id,
    ).first()

    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    notification.is_read = True
    db.commit()

    return {"message": "Notification marked as read"}

# ---------------- DOCTOR APPOINTMENT STATUS MANAGEMENT ----------------


@app.patch(
    "/doctors/appointments/{appointment_id}/status",
    response_model=AppointmentResponse,
)
def update_appointment_status(
    appointment_id: int,
    update: AppointmentStatusUpdate,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == current_doctor.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status == "pending":
        if update.status not in ["accepted", "rejected"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Pending appointments can only be accepted or rejected",
            )

    elif appointment.status == "accepted":
        if update.status != "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Accepted appointments can only be marked as completed",
            )

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This appointment can no longer be updated",
        )

    appointment.status = update.status

    try:
        # Create a notification for the patient
        # when the doctor accepts or rejects an appointment.
        if update.status in ["accepted", "rejected"]:
            patient_notification = Notification(
                patient_id=appointment.patient_id,
                appointment_id=appointment.id,
                notification_type=f"appointment_{update.status}",
                title=(
                    "Appointment Accepted"
                    if update.status == "accepted"
                    else "Appointment Rejected"
                ),
                message=(
                    "Your appointment request has been accepted."
                    if update.status == "accepted"
                    else "Your appointment request has been rejected."
                ),
            )

            db.add(patient_notification)

        db.commit()
        db.refresh(appointment)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Appointment status update failed",
        )

    return appointment



# ---------------- DOCTOR CONSULTATION MANAGEMENT ----------------

@app.post(
    "/doctors/appointments/{appointment_id}/consultation",
    response_model=ConsultationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_consultation(
    appointment_id: int,
    consultation: ConsultationCreate,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == current_doctor.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status not in ["accepted", "completed"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only accepted or completed appointments can receive consultations",
        )

    existing_consultation = db.query(Consultation).filter(
        Consultation.appointment_id == appointment_id
    ).first()

    if existing_consultation:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Consultation already exists for this appointment",
        )

    new_consultation = Consultation(
        appointment_id=appointment.id,
        patient_id=appointment.patient_id,
        doctor_id=current_doctor.id,
        diagnosis=consultation.diagnosis,
        consultation_notes=consultation.consultation_notes,
        treatment_plan=consultation.treatment_plan,
    )

    try:
        db.add(new_consultation)
        appointment.status = "completed"
        db.commit()
        db.refresh(new_consultation)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Consultation could not be saved",
        )

    return new_consultation


# ---------------- PATIENT CONSULTATION HISTORY ----------------

@app.get(
    "/consultations/mine",
    response_model=list[PatientConsultationResponse],
)
def get_my_consultations(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return db.query(Consultation).filter(
        Consultation.patient_id == current_patient.id
    ).order_by(
        Consultation.created_at.desc()
    ).all()


# ---------------- DOCTOR CARE PLAN MANAGEMENT ----------------

@app.post(
    "/doctors/appointments/{appointment_id}/care-plan",
    response_model=CarePlanResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_care_plan(
    appointment_id: int,
    care_plan: CarePlanCreate,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == current_doctor.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A care plan can only be created after consultation completion",
        )

    existing_plan = db.query(CarePlan).filter(
        CarePlan.appointment_id == appointment_id
    ).first()

    if existing_plan:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A care plan already exists for this appointment",
        )

    consultation = db.query(Consultation).filter(
        Consultation.appointment_id == appointment_id
    ).first()

    if not consultation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Consultation record is required before creating a care plan",
        )

    new_plan = CarePlan(
        appointment_id=appointment.id,
        patient_id=appointment.patient_id,
        doctor_id=current_doctor.id,
        title=care_plan.title,
        summary=care_plan.summary,
    )

    try:
        db.add(new_plan)
        db.flush()

        for action_data in care_plan.actions:
            new_action = CarePlanAction(
                care_plan_id=new_plan.id,
                action_type=action_data.action_type,
                title=action_data.title,
                instructions=action_data.instructions,
                due_date=action_data.due_date,
                status="pending",
            )
            db.add(new_action)

        db.commit()
        db.refresh(new_plan)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Care plan could not be created",
        )

    return new_plan


# ---------------- PATIENT CARE PLAN HISTORY ----------------

@app.get(
    "/care-plans/mine",
    response_model=list[PatientCarePlanResponse],
)
def get_my_care_plans(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    care_plans = db.query(CarePlan).filter(
        CarePlan.patient_id == current_patient.id
    ).order_by(
        CarePlan.created_at.desc()
    ).all()

    results = []

    for plan in care_plans:
        actions = db.query(CarePlanAction).filter(
            CarePlanAction.care_plan_id == plan.id
        ).order_by(
            CarePlanAction.created_at.asc()
        ).all()

        action_results = []

        for action in actions:
            care_gap = db.query(CareGap).filter(
                CareGap.action_id == action.id
            ).first()

            action_results.append({
                "id": action.id,
                "care_plan_id": action.care_plan_id,
                "action_type": action.action_type,
                "title": action.title,
                "instructions": action.instructions,
                "due_date": action.due_date,
                "status": action.status,
                "care_gap_status": (
                    care_gap.status if care_gap else None
                ),
                "doctor_response": (
                    care_gap.doctor_response if care_gap else None
                ),
                "created_at": action.created_at,
                "completed_at": action.completed_at,
            })

        results.append({
            "id": plan.id,
            "appointment_id": plan.appointment_id,
            "patient_id": plan.patient_id,
            "doctor_id": plan.doctor_id,
            "title": plan.title,
            "summary": plan.summary,
            "created_at": plan.created_at,
            "actions": action_results,
        })

    return results


# ---------------- DOCTOR CARE MANAGEMENT HISTORY ----------------

@app.get("/doctors/care-management/history")
def get_doctor_care_management_history(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    care_plans = db.query(CarePlan).filter(
        CarePlan.doctor_id == current_doctor.id
    ).order_by(
        CarePlan.created_at.desc()
    ).all()

    plan_results = []

    for plan in care_plans:
        actions = db.query(CarePlanAction).filter(
            CarePlanAction.care_plan_id == plan.id
        ).order_by(
            CarePlanAction.created_at.asc()
        ).all()

        action_results = []

        for action in actions:
            care_gap = db.query(CareGap).filter(
                CareGap.action_id == action.id,
                CareGap.doctor_id == current_doctor.id,
            ).first()

            action_results.append({
                "id": action.id,
                "action_type": action.action_type,
                "title": action.title,
                "instructions": action.instructions,
                "due_date": action.due_date,
                "status": action.status,
                "created_at": action.created_at,
                "completed_at": action.completed_at,
                "care_gap": (
                    {
                        "id": care_gap.id,
                        "barrier": care_gap.barrier,
                        "patient_notes": care_gap.patient_notes,
                        "suggestion": care_gap.suggestion,
                        "doctor_response": care_gap.doctor_response,
                        "status": care_gap.status,
                        "created_at": care_gap.created_at,
                        "resolved_at": care_gap.resolved_at,
                    }
                    if care_gap else None
                ),
            })

        plan_results.append({
            "id": plan.id,
            "appointment_id": plan.appointment_id,
            "patient_id": plan.patient_id,
            "doctor_id": plan.doctor_id,
            "title": plan.title,
            "summary": plan.summary,
            "created_at": plan.created_at,
            "actions": action_results,
        })

    return {
        "total_care_plans": len(plan_results),
        "care_plans": plan_results,
    }

# ---------------- PATIENT CARE ACTION STATUS UPDATE ----------------

@app.patch(
    "/care-actions/{action_id}/status",
    response_model=CarePlanActionResponse,
)
def update_care_action_status(
    action_id: int,
    update: CareActionStatusUpdate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    action = db.query(CarePlanAction).join(
        CarePlan,
        CarePlan.id == CarePlanAction.care_plan_id,
    ).filter(
        CarePlanAction.id == action_id,
        CarePlan.patient_id == current_patient.id,
    ).first()

    if not action:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Care action not found",
        )

    if action.status == "completed" and update.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A completed care action cannot be changed back",
        )

    try:
        action.status = update.status

        if update.status == "completed":
            action.completed_at = datetime.now(timezone.utc)
        else:
            action.completed_at = None

        db.commit()
        db.refresh(action)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Care action status could not be updated",
        )

    return action


# ---------------- PATIENT CARE GAP REPORTING ----------------

@app.post(
    "/care-actions/{action_id}/report-gap",
    response_model=CareGapResponse,
    status_code=status.HTTP_201_CREATED,
)
def report_care_gap(
    action_id: int,
    report: CareGapReportCreate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    action = db.query(CarePlanAction).join(
        CarePlan,
        CarePlan.id == CarePlanAction.care_plan_id,
    ).filter(
        CarePlanAction.id == action_id,
        CarePlan.patient_id == current_patient.id,
    ).first()

    if not action:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Care action not found",
        )

    if action.status == "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A completed care action cannot be reported as a care gap",
        )

    suggestions = {
        "cost": (
            "Contact your doctor or clinic to discuss affordable care options. "
            "Do not change prescribed medicines without clinician advice."
        ),
        "distance": (
            "Contact your clinic to discuss a suitable nearby service or "
            "remote follow-up, if clinically appropriate."
        ),
        "availability": (
            "Contact your clinic to arrange an available appointment or test slot."
        ),
        "forgot": (
            "Set a reminder and contact your care team if a dose or appointment "
            "was missed. Do not double a dose unless instructed."
        ),
        "unclear_instructions": (
            "Contact your doctor or pharmacist to clarify the instructions "
            "before changing the care plan."
        ),
        "other": (
            "Contact your care team to discuss the barrier and agree on the next step."
        ),
    }

    existing_gap = db.query(CareGap).filter(
        CareGap.action_id == action.id
    ).first()

    try:
        action.status = "missed"

        if existing_gap:
            existing_gap.barrier = report.barrier
            existing_gap.patient_notes = report.patient_notes
            existing_gap.suggestion = suggestions[report.barrier]
            existing_gap.status = "unresolved"
            existing_gap.resolved_at = None
            existing_gap.doctor_response = None

            db.commit()
            db.refresh(existing_gap)
            return existing_gap

        care_plan_doctor_id = db.query(
            CarePlan.doctor_id
        ).filter(
            CarePlan.id == action.care_plan_id
        ).scalar()

        new_gap = CareGap(
            action_id=action.id,
            patient_id=current_patient.id,
            doctor_id=care_plan_doctor_id,
            barrier=report.barrier,
            patient_notes=report.patient_notes,
            suggestion=suggestions[report.barrier],
            status="unresolved",
        )

        db.add(new_gap)
        db.commit()
        db.refresh(new_gap)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Care gap report could not be saved",
        )

    return new_gap


# ---------------- DOCTOR UNRESOLVED CARE GAPS ----------------

@app.get(
    "/doctors/care-gaps",
    response_model=list[CareGapResponse],
)
def get_doctor_care_gaps(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    return db.query(CareGap).filter(
        CareGap.doctor_id == current_doctor.id,
        CareGap.status == "unresolved",
    ).order_by(
        CareGap.created_at.asc()
    ).all()


# ---------------- DOCTOR RESOLVE CARE GAP ----------------

@app.patch(
    "/doctors/care-gaps/{gap_id}/resolve",
    response_model=CareGapResponse,
)
def resolve_care_gap(
    gap_id: int,
    resolve_request: CareGapResolveRequest,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    care_gap = db.query(CareGap).filter(
        CareGap.id == gap_id,
        CareGap.doctor_id == current_doctor.id,
    ).first()

    if not care_gap:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Care gap not found",
        )

    if care_gap.status == "resolved":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Care gap is already resolved",
        )

    doctor_response = resolve_request.doctor_response.strip()

    if len(doctor_response) < 5:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Doctor response must contain at least 5 non-space characters",
        )

    care_gap.doctor_response = doctor_response
    care_gap.status = "resolved"
    care_gap.resolved_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(care_gap)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Care gap could not be resolved",
        )

    return care_gap


# ---------------- PATIENT UPLOAD MEDICAL RECORD ----------------

@app.post(
    "/medical-records/upload",
    response_model=MedicalRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_medical_record(
    title: str = Form(..., min_length=2, max_length=200),
    record_type: str = Form(...),
    description: str | None = Form(default=None, max_length=2000),
    file: UploadFile = File(...),
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    allowed_record_types = {
        "lab_report",
        "prescription",
        "medical_report",
        "discharge_summary",
        "scan",
        "other",
    }

    if record_type not in allowed_record_types:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid medical record type",
        )

    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a file",
        )

    original_filename = Path(
        file.filename.replace("\\", "/")
    ).name

    if not original_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename",
        )

    extension = Path(original_filename).suffix.lower()

    if extension not in ALLOWED_MEDICAL_RECORD_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, JPG, JPEG and PNG files are allowed",
        )

    content_type = ALLOWED_MEDICAL_RECORD_TYPES[extension]

    if file.content_type != content_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content type does not match its extension",
        )

    file_content = await file.read(
        MAX_MEDICAL_RECORD_SIZE + 1
    )

    if not file_content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty",
        )

    if len(file_content) > MAX_MEDICAL_RECORD_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size cannot exceed 10 MB",
        )

    valid_signature = False

    if extension == ".pdf":
        valid_signature = file_content.startswith(b"%PDF-")

    elif extension in {".jpg", ".jpeg"}:
        valid_signature = file_content.startswith(b"\xff\xd8\xff")

    elif extension == ".png":
        valid_signature = file_content.startswith(
            b"\x89PNG\r\n\x1a\n"
        )

    if not valid_signature:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file does not contain a valid file signature",
        )

    stored_filename = f"{uuid4().hex}{extension}"
    storage_path = MEDICAL_RECORD_STORAGE / stored_filename

    try:
        storage_path.write_bytes(file_content)

        medical_record = MedicalRecord(
            patient_id=current_patient.id,
            uploaded_by_role="patient",
            uploaded_by_doctor_id=None,
            consultation_id=None,
            title=title.strip(),
            record_type=record_type,
            description=description.strip() if description else None,
            original_filename=original_filename[:255],
            stored_filename=stored_filename,
            content_type=content_type,
            file_size=len(file_content),
        )

        db.add(medical_record)
        db.commit()
        db.refresh(medical_record)

    except Exception:
        db.rollback()

        if storage_path.exists():
            storage_path.unlink()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Medical record could not be saved",
        )

    return medical_record


# ---------------- PATIENT VIEW MEDICAL RECORDS ----------------

@app.get(
    "/medical-records/mine",
    response_model=list[MedicalRecordResponse],
)
def get_my_medical_records(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return db.query(MedicalRecord).filter(
        MedicalRecord.patient_id == current_patient.id
    ).order_by(
        MedicalRecord.created_at.desc()
    ).all()


# ---------------- PATIENT DOWNLOAD MEDICAL RECORD ----------------

@app.get("/medical-records/{record_id}/download")
def download_medical_record(
    record_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    record = db.query(MedicalRecord).filter(
        MedicalRecord.id == record_id,
        MedicalRecord.patient_id == current_patient.id,
    ).first()

    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medical record not found",
        )

    storage_path = MEDICAL_RECORD_STORAGE / record.stored_filename

    if not storage_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medical record file is missing",
        )

    return FileResponse(
        path=storage_path,
        media_type=record.content_type,
        filename=record.original_filename,
    )


# ---------------- DOCTOR VIEW PATIENT MEDICAL RECORDS ----------------

@app.get(
    "/doctors/patients/{patient_id}/medical-records",
    response_model=list[MedicalRecordResponse],
)
def get_patient_medical_records_for_doctor(
    patient_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    eligible_appointment = db.query(Appointment).filter(
        Appointment.patient_id == patient_id,
        Appointment.doctor_id == current_doctor.id,
        Appointment.status.in_(["accepted", "completed"]),
    ).first()

    if not eligible_appointment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this patient's records",
        )

    return db.query(MedicalRecord).filter(
        MedicalRecord.patient_id == patient_id
    ).order_by(
        MedicalRecord.created_at.desc()
    ).all()


# ---------------- DOCTOR DOWNLOAD PATIENT MEDICAL RECORD ----------------

@app.get("/doctors/medical-records/{record_id}/download")
def download_patient_medical_record_for_doctor(
    record_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    record = db.query(MedicalRecord).filter(
        MedicalRecord.id == record_id
    ).first()

    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medical record not found",
        )

    eligible_appointment = db.query(Appointment).filter(
        Appointment.patient_id == record.patient_id,
        Appointment.doctor_id == current_doctor.id,
        Appointment.status.in_(["accepted", "completed"]),
    ).first()

    if not eligible_appointment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to download this patient's record",
        )

    storage_path = MEDICAL_RECORD_STORAGE / record.stored_filename

    if not storage_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medical record file is missing",
        )

    return FileResponse(
        path=storage_path,
        media_type=record.content_type,
        filename=record.original_filename,
    )


# ---------------- PATIENT LIVE VIDEO SESSION ----------------

@app.post(
    "/appointments/{appointment_id}/video-session",
    response_model=VideoSessionResponse,
)
def get_or_create_patient_video_session(
    appointment_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.patient_id == current_patient.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status != "accepted":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Video consultation is available only for accepted appointments",
        )

    video_session = db.query(VideoSession).filter(
        VideoSession.appointment_id == appointment.id
    ).first()

    if video_session:
        if video_session.status == "ended":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This video consultation has already ended",
            )
        return video_session

    video_session = VideoSession(
        appointment_id=appointment.id,
        patient_id=appointment.patient_id,
        doctor_id=appointment.doctor_id,
        room_id=f"careloop-{uuid4().hex}",
        status="scheduled",
    )

    db.add(video_session)
    db.commit()
    db.refresh(video_session)

    return video_session


# ---------------- DOCTOR LIVE VIDEO SESSION ----------------

@app.post(
    "/doctors/appointments/{appointment_id}/video-session",
    response_model=VideoSessionResponse,
)
def get_doctor_video_session(
    appointment_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == current_doctor.id,
    ).first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status != "accepted":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Video consultation is available only for accepted appointments",
        )

    video_session = db.query(VideoSession).filter(
        VideoSession.appointment_id == appointment.id
    ).first()

    if not video_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient has not created a video session yet",
        )

    return video_session


# ---------------- LIVE VIDEO SESSION LIFECYCLE ----------------

def update_video_session_status(
    appointment_id: int,
    new_status: str,
    current_user_id: int,
    user_role: str,
    db: Session,
):
    appointment_query = db.query(Appointment).filter(
        Appointment.id == appointment_id
    )

    if user_role == "patient":
        appointment_query = appointment_query.filter(
            Appointment.patient_id == current_user_id
        )
    else:
        appointment_query = appointment_query.filter(
            Appointment.doctor_id == current_user_id
        )

    appointment = appointment_query.first()

    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if appointment.status != "accepted":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Video session requires an accepted appointment",
        )

    video_session = db.query(VideoSession).filter(
        VideoSession.appointment_id == appointment_id
    ).first()

    if not video_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video session not found",
        )

    if video_session.status == "ended":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Video session has already ended",
        )

    if new_status == "active":
        if video_session.status == "scheduled":
            video_session.status = "active"
            video_session.started_at = datetime.now(timezone.utc)

    elif new_status == "ended":
        video_session.status = "ended"
        video_session.ended_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(video_session)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update video session",
        )

    return video_session


@app.post(
    "/appointments/{appointment_id}/video-session/join",
    response_model=VideoSessionResponse,
)
def patient_join_video_session(
    appointment_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return update_video_session_status(
        appointment_id=appointment_id,
        new_status="active",
        current_user_id=current_patient.id,
        user_role="patient",
        db=db,
    )


@app.post(
    "/appointments/{appointment_id}/video-session/end",
    response_model=VideoSessionResponse,
)
def patient_end_video_session(
    appointment_id: int,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    return update_video_session_status(
        appointment_id=appointment_id,
        new_status="ended",
        current_user_id=current_patient.id,
        user_role="patient",
        db=db,
    )


@app.post(
    "/doctors/appointments/{appointment_id}/video-session/join",
    response_model=VideoSessionResponse,
)
def doctor_join_video_session(
    appointment_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    return update_video_session_status(
        appointment_id=appointment_id,
        new_status="active",
        current_user_id=current_doctor.id,
        user_role="doctor",
        db=db,
    )


@app.post(
    "/doctors/appointments/{appointment_id}/video-session/end",
    response_model=VideoSessionResponse,
)
def doctor_end_video_session(
    appointment_id: int,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    return update_video_session_status(
        appointment_id=appointment_id,
        new_status="ended",
        current_user_id=current_doctor.id,
        user_role="doctor",
        db=db,
    )




# ---------------- PATIENT AI HEALTH ASSISTANT ----------------

@app.post(
    "/patients/me/health-chat",
    response_model=HealthChatResponse,
)
def patient_health_chat(
    request: HealthChatRequest,
    current_patient: Patient = Depends(get_current_patient),
):
    if not request.message.strip():
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty",
        )

    return HealthChatResponse(
        **health_chat(current_patient.id, request)
    )
# ---------------- SESSION HANDOFF ----------------

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from backend.session_handoff import human_handoff_store
import jwt
from backend.auth import SECRET_KEY, ALGORITHM

class SessionHandoffRequest(BaseModel):
    code: str = Field(
        min_length=43,
        max_length=43,
        pattern=r"^[A-Za-z0-9_-]{43}$"
    )


@app.post("/auth/handoff/issue")
def issue_session_handoff(
    request: Request,
    current_patient: Patient = Depends(get_current_patient),
):
    authorization = request.headers.get("Authorization", "")

    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    token = authorization[7:]

    code = human_handoff_store.issue(token)

    return JSONResponse(
        content={
            "code": code,
            "expires_in": 30
        },
        headers={"Cache-Control": "no-store"}
    )


@app.post("/auth/handoff/redeem")
def redeem_session_handoff(
    body: SessionHandoffRequest,
    db: Session = Depends(get_db),
):
    token = human_handoff_store.redeem(body.code)

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "role"]}
        )

        if payload["role"] != "patient":
            raise ValueError("Invalid account role")

        patient_id = int(payload["sub"])

    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session"
        )

    patient = db.query(Patient).filter(
        Patient.id == patient_id
    ).first()

    if patient is None:
        raise HTTPException(
            status_code=401,
            detail="Account unavailable"
        )

    return JSONResponse(
        content={
            "access_token": token,
            "token_type": "bearer",
            "role": "patient",
            "full_name": patient.full_name
        },
        headers={"Cache-Control": "no-store"}
    )

