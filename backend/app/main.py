import asyncio
import time
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.core.metrics import HTTP_REQUEST_DURATION, HTTP_REQUESTS_TOTAL
from app.services.live_ingest import refresh_all_cities_on_startup

settings = get_settings()
configure_logging()


async def _wake_companion_services() -> None:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.get("https://aerovariance-api.onrender.com/")
    except Exception:
        pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    refresh_all_cities_on_startup()
    asyncio.create_task(_wake_companion_services())
    yield


app = FastAPI(
    title="AirSense India API",
    description="AI-powered Urban Air Quality Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def metrics_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = time.perf_counter() - start
    HTTP_REQUESTS_TOTAL.labels(
        method=request.method,
        path=request.url.path,
        status=str(response.status_code),
    ).inc()
    HTTP_REQUEST_DURATION.labels(method=request.method, path=request.url.path).observe(duration)
    return response


app.include_router(api_router, prefix="/api/v1")
