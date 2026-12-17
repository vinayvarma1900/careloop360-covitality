
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Index,
    Integer,
    String,
)

from backend.database import Base


class Doctor(Base):
    __tablename__ = "doctors"

    __table_args__ = (
        Index(
            "uq_doctors_phone",
            "phone",
            unique=True,
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    # Doctor account details
    full_name = Column(String(100), nullable=False)
    email = Column(
        String(255),
        unique=True,
        index=True,
        nullable=False,
    )
    hashed_password = Column(String(255), nullable=False)

    # Professional details
    specialization = Column(String(150), nullable=False)
    qualification = Column(String(150), nullable=False)
    hospital_name = Column(String(200), nullable=False)
    experience_years = Column(Integer, nullable=False)
        # Clinic / hospital location
    clinic_address = Column(String(300), nullable=True)
    location_name = Column(String(255), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    # Contact details
    phone = Column(String(20), nullable=True)

    # Admin verification status
    verification_status = Column(
        String(20),
        default="pending",
        nullable=False,
        index=True,
    )

    # Backward compatibility with existing code
    @property
    def is_verified(self):
        return self.verification_status == "approved"

    @is_verified.setter
    def is_verified(self, value):
        self.verification_status = (
            "approved" if value else "pending"
        )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
