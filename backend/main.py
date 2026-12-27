import asyncio
from contextlib import asynccontextmanager, suppress
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel

from api.v1.api import api_router
from cache.redis import redis_manager
from core.config import settings
from httpxC.http_client import http_client
from middleware.request_id import RequestIDMiddleware
from tasks.tasks import site_check, cleanup_status_history
from core.dependencies import ml_models


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    await redis_manager.connect()

    redis = redis_manager.get_client()
    app.state.redis = redis

    site_check_task = asyncio.create_task(
        site_check(redis),
        name="site-check",
    )
    cleanup_status_history_task = asyncio.create_task(
        cleanup_status_history(),
        name="cleanup-status-history",
    )

    # Downloads ~480MB 'small' model on first run; uses ~1GB RAM with int8 on CPU
    # For English-only, use "small.en" for slightly better accuracy at the exact same speed
    ml_models["whisper"] = WhisperModel("small", device="cpu", compute_type="int8")


    try:
        yield
    finally:
        ml_models.clear()
        site_check_task.cancel()
        cleanup_status_history_task.cancel()

        with suppress(asyncio.CancelledError):
            await site_check_task
        with suppress(asyncio.CancelledError):
            await cleanup_status_history_task

        await redis_manager.disconnect()
        await http_client.aclose()


app = FastAPI(
    title="Watchtower API",
    lifespan=lifespan,
)


app.add_middleware(RequestIDMiddleware)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=[
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
    ],
    allow_headers=[
        "Accept",
        "Authorization",
        "Content-Type",
        "Origin",
    ],
)


app.include_router(api_router, prefix="/api/v1")
