
"""POST /api/grover: Grover's search."""

from fastapi import APIRouter, HTTPException

from app.engine.games import grover
from app.engine.qiskit_sim import QiskitSimulator
from app.schemas import GroverRequest, RunResponse

router = APIRouter(prefix="/grover", tags=["grover"])


@router.post("", response_model=RunResponse)
def run_grover(request: GroverRequest) -> RunResponse:
    """Run Grover's search using the shared Qiskit simulator."""

    simulator = QiskitSimulator(shots=request.shots)

    try:
        result = simulator.execute(
            game=grover,
            n=request.n_qubits,
            hidden=request.target,
            operations=request.ops,
            shots=request.shots,
            noise_settings=request.noise,
            seed=request.seed,
        )

        return RunResponse(**result)

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc
