
"""POST /api/grover: Grover's search."""

from fastapi import APIRouter, HTTPException

from app.engine.classical import grover_classical
from app.engine.games import grover
from app.engine.qiskit_sim import QiskitSimulator
from app.schemas import GroverRequest, RunResponse

router = APIRouter(prefix="/grover", tags=["grover"])


@router.post("", response_model=RunResponse)
def run_grover(request: GroverRequest) -> RunResponse:
    """Run Grover's search and its classical competitor."""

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

        # Add the classical linear-search result.
        if request.include_classical:
            result["classical"] = grover_classical(
                n=request.n_qubits,
                target=request.target,
            )
        else:
            result["classical"] = None

        return RunResponse(**result)

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc
