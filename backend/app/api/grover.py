"""POST /api/grover: Grover's search."""

from fastapi import APIRouter, HTTPException, status

from app.schemas import GroverRequest, RunResponse

router = APIRouter(prefix="/grover", tags=["grover"])


@router.post("", response_model=RunResponse)
def run_grover(request: GroverRequest) -> RunResponse:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "Grover's search is not implemented yet.")
