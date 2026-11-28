
"""POST /api/bv: Bernstein-Vazirani."""

from fastapi import APIRouter, HTTPException

from app.engine.classical import bv_classical
from app.engine.games import bv
from app.engine.qiskit_sim import QiskitSimulator
from app.schemas import BvRequest, RunResponse

router = APIRouter(prefix="/bv", tags=["bv"])


@router.post("", response_model=RunResponse)
def run_bv(request: BvRequest) -> RunResponse:
    """Run Bernstein-Vazirani and its classical competitor."""

    simulator = QiskitSimulator(shots=request.shots)

    try:
        result = simulator.execute(
            game=bv,
            n=request.n_qubits,
            hidden=request.secret,
            operations=request.ops,
            shots=request.shots,
            noise_settings=request.noise,
            seed=request.seed,
        )

        # Add the classical BV result.
        if request.include_classical:
            result["classical"] = bv_classical(
                n=request.n_qubits,
                secret=request.secret,
            )
        else:
            result["classical"] = None

        return RunResponse(**result)

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc
