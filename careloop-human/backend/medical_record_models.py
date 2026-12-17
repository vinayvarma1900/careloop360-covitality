
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)

from backend.database import Base


class MedicalRecord(Base):
    __tablename__ = "medical_records"

    id = Column(Integer, primary_key=True, index=True)

    patient_id = Column(
        Integer,
        ForeignKey("patients.id"),
        nullable=False,
        index=True
    )

    uploaded_by_role = Column(
        String(20),
        nullable=False
    )

    uploaded_by_doctor_id = Column(
        Integer,
        ForeignKey("doctors.id"),
        nullable=True,
        index=True
    )

    consultation_id = Column(
        Integer,
        ForeignKey("consultations.id"),
        nullable=True,
        index=True
    )

    title = Column(String(200), nullable=False)
    record_type = Column(String(50), nullable=False)
    description = Column(Text, nullable=True)

    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(100), unique=True, nullable=False)
    content_type = Column(String(100), nullable=False)
    file_size = Column(Integer, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )
