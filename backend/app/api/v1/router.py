from fastapi import APIRouter

from app.api.v1 import (
    assistant,
    attribution,
    auth,
    cities,
    citizen,
    compare,
    enforcement,
    forecast,
    system,
    ws,
)

api_router = APIRouter()
api_router.include_router(system.router)
api_router.include_router(auth.router)
api_router.include_router(cities.router)
api_router.include_router(attribution.router)
api_router.include_router(forecast.router)
api_router.include_router(enforcement.router)
api_router.include_router(citizen.router)
api_router.include_router(compare.router)
api_router.include_router(assistant.router)
api_router.include_router(ws.router)
