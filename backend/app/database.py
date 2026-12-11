import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

_raw_url = os.getenv("DATABASE_URL", "postgresql://sabi_user:sabi_pass@localhost:5432/sabi_db")
# SQLAlchemy 2.1+ requires postgresql+psycopg2 driver specifier when psycopg3 is absent
DATABASE_URL = _raw_url.replace("postgresql://", "postgresql+psycopg2://", 1) if "://" in _raw_url and "+psycopg" not in _raw_url else _raw_url

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
