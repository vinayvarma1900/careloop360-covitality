import os
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import StaticPool


BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_PATH = BASE_DIR / "careloop.db"

TEST_MODE = os.getenv("CARELOOP_TEST_MODE", "0") == "1"


if TEST_MODE:
    DATABASE_URL = "sqlite://"

    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

else:
    DATABASE_URL = URL.create(
        drivername="sqlite",
        database=str(DATABASE_PATH)
    )

    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False}
    )


@event.listens_for(engine, "connect")
def enable_sqlite_foreign_keys(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)


Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
