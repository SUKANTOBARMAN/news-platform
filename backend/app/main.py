"""
Application entrypoint.
Run locally with: uvicorn app.main:app --reload
"""
import asyncio
from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1.public.seo import router as seo_router
from app.api.v1.router import api_router
from app.core.config import settings
from app.services.scheduler import scheduler_loop


@asynccontextmanager
async def lifespan(app: FastAPI):
    stop = asyncio.Event()
    task = asyncio.create_task(scheduler_loop(stop))
    yield
    stop.set()
    await task


app = FastAPI(
    title=settings.APP_NAME,
    openapi_url=None if settings.APP_ENV == "production" else f"{settings.API_V1_PREFIX}/openapi.json",
    docs_url=None if settings.APP_ENV == "production" else f"{settings.API_V1_PREFIX}/docs",
    redoc_url=None,
    lifespan=lifespan,
)

if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(api_router, prefix=settings.API_V1_PREFIX)
# রুট-লেভেলে SEO ফাইল (/sitemap.xml, /rss.xml, /robots.txt, /share/{slug} ...) — প্রক্সি এগুলো ফরওয়ার্ড করে
app.include_router(seo_router, include_in_schema=False)


@app.get("/")
def root():
    return {"service": settings.APP_NAME, "status": "ok"}
