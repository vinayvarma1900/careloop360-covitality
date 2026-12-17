
import sqlite3
from pathlib import Path


# Locate the database in the main CARELOOP-360 folder
BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "careloop.db"


def migrate_doctor_status():
    if not DATABASE_PATH.exists():
        raise FileNotFoundError(
            f"Database not found: {DATABASE_PATH}"
        )

    connection = sqlite3.connect(DATABASE_PATH)

    try:
        connection.execute("BEGIN IMMEDIATE")

        columns = {
            row[1]
            for row in connection.execute(
                "PRAGMA table_info(doctors)"
            ).fetchall()
        }

        if not columns:
            raise RuntimeError(
                "The doctors table does not exist."
            )

        if "is_verified" not in columns:
            raise RuntimeError(
                "The old is_verified column was not found. "
                "Migration stopped to protect your data."
            )

        if "verification_status" not in columns:
            connection.execute(
                """
                ALTER TABLE doctors
                ADD COLUMN verification_status
                VARCHAR(20) NOT NULL DEFAULT 'pending'
                """
            )

            connection.execute(
                """
                UPDATE doctors
                SET verification_status =
                    CASE
                        WHEN is_verified = 1 THEN 'approved'
                        ELSE 'pending'
                    END
                """
            )

            print("New verification_status column created.")
        else:
            print(
                "verification_status already exists. "
                "Existing statuses preserved."
            )

        connection.commit()

        doctors = connection.execute(
            """
            SELECT id, email, verification_status
            FROM doctors
            ORDER BY id
            """
        ).fetchall()

        print("\nMIGRATION SUCCESSFUL")
        print("Doctor records:")

        for doctor in doctors:
            print(
                f"ID: {doctor[0]} | "
                f"Email: {doctor[1]} | "
                f"Status: {doctor[2]}"
            )

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


if __name__ == "__main__":
    migrate_doctor_status()
