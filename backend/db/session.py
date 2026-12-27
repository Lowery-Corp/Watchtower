import os

from sqlalchemy import pool
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from core.config import settings

engine = create_async_engine(
    settings.database_url,
    echo=False,
    **({"poolclass": pool.NullPool} if os.getenv("WATCHTOWER_DB_TESTS") == "1" else {}),
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)
