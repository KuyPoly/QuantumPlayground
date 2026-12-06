"""FastAPI app: CORS, health check and the algorithm routers."""

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import bv, grover, noise, qft, qrng

app = FastAPI(title="Quantum Playground API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


api.include_router(grover.router)
api.include_router(bv.router)
api.include_router(qft.router)
api.include_router(noise.router)
api.include_router(qrng.router)

app.include_router(api)
