import pytest
from pydantic import ValidationError

from backend.schemas import MedicationCreate


def valid_medication_data():
    return {
        "medicine_name": "Paracetamol",
        "dosage": "500 mg",
        "frequency": "Twice daily",
        "instructions": "After food",
        "start_date": "2026-12-05",
        "end_date": "2026-12-10"
    }


def test_valid_medication_dates_are_accepted():
    medication = MedicationCreate(**valid_medication_data())

    assert medication.start_date == "2026-12-05"
    assert medication.end_date == "2026-12-10"


def test_invalid_start_date_is_rejected():
    data = valid_medication_data()
    data["start_date"] = "2026-99-45"

    with pytest.raises(ValidationError):
        MedicationCreate(**data)


def test_invalid_end_date_is_rejected():
    data = valid_medication_data()
    data["end_date"] = "2026-02-30"

    with pytest.raises(ValidationError):
        MedicationCreate(**data)


def test_end_date_before_start_date_is_rejected():
    data = valid_medication_data()
    data["start_date"] = "2026-12-10"
    data["end_date"] = "2026-12-05"

    with pytest.raises(ValidationError):
        MedicationCreate(**data)


def test_end_date_can_be_omitted():
    data = valid_medication_data()
    data["end_date"] = None

    medication = MedicationCreate(**data)

    assert medication.end_date is None
