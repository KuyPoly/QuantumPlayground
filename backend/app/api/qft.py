"""POST /api/qft: Quantum Fourier Transform."""

from fastapi import APIRouter, HTTPException, status

from app.schemas import QftRequest, RunResponse

router = APIRouter(prefix="/qft", tags=["qft"])


@router.post("", response_model=RunResponse)
def run_qft(request: QftRequest) -> RunResponse:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "Quantum Fourier Transform is not implemented yet.")
