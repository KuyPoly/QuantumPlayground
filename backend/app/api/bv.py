"""POST /api/bv: Bernstein-Vazirani."""

from fastapi import APIRouter, HTTPException, status

from app.schemas import BvRequest, RunResponse

router = APIRouter(prefix="/bv", tags=["bv"])


@router.post("", response_model=RunResponse)
def run_bv(request: BvRequest) -> RunResponse:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "Bernstein-Vazirani is not implemented yet.")
