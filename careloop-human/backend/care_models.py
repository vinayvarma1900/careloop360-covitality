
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


class CarePlan(Base):
    __tablename__ = "care_plans"

    id = Column(Integer, primary_key=True, index=True)

    appointment_id = Column(
        Integer,
        ForeignKey("appointments.id"),
        nullable=False,
        unique=True,
        index=True,
    )

    patient_id = Column(
        Integer,
        ForeignKey("patients.id"),
        nullable=False,
        index=True,
    )

    doctor_id = Column(
        Integer,
        ForeignKey("doctors.id"),
        nullable=False,
        index=True,
    )

    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class CarePlanAction(Base):
    __tablename__ = "care_plan_actions"

    id = Column(Integer, primary_key=True, index=True)

    care_plan_id = Column(
        Integer,
        ForeignKey("care_plans.id"),
        nullable=False,
        index=True,
    )

    action_type = Column(
        String(30),
        nullable=False,
    )

    title = Column(String(200), nullable=False)
    instructions = Column(Text, nullable=True)
    due_date = Column(DateTime(timezone=True), nullable=True)

    status = Column(
        String(20),
        default="pending",
        nullable=False,
        index=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    completed_at = Column(
        DateTime(timezone=True),
        nullable=True,
    )


class CareGap(Base):
    __tablename__ = "care_gaps"

    id = Column(Integer, primary_key=True, index=True)

    action_id = Column(
        Integer,
        ForeignKey("care_plan_actions.id"),
        nullable=False,
        unique=True,
        index=True,
    )

    patient_id = Column(
        Integer,
        ForeignKey("patients.id"),
        nullable=False,
        index=True,
    )

    doctor_id = Column(
        Integer,
        ForeignKey("doctors.id"),
        nullable=False,
        index=True,
    )

    barrier = Column(String(40), nullable=False)
    patient_notes = Column(Text, nullable=True)
    suggestion = Column(Text, nullable=False)
    doctor_response = Column(Text, nullable=True)

    status = Column(
        String(20),
        default="unresolved",
        nullable=False,
        index=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    resolved_at = Column(
        DateTime(timezone=True),
        nullable=True,
    )
