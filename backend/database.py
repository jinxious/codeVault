import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# Ensure .env is loaded from backend directory
env_path = Path(__file__).resolve().parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if os.getenv("VERCEL"):
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not set")
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
else:
    sqlite_path = Path(__file__).resolve().parent / "codevault.db"
    sqlite_url = f"sqlite:///{sqlite_path.as_posix()}"

    if DATABASE_URL:
        try:
            test_engine = create_engine(DATABASE_URL, pool_pre_ping=True)
            with test_engine.connect():
                pass
            engine = test_engine
        except Exception as e:
            print(f"Warning: PostgreSQL connection failed ({e}). Falling back to SQLite: {sqlite_url}")
            engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})
    else:
        engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})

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
