
"""POST /api/bv: Bernstein-Vazirani."""

from fastapi import APIRouter, HTTPException, Query
from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator

from app.engine.classical import bv_classical
from app.engine.games import bv
from app.engine.qiskit_sim import QiskitSimulator
from app.schemas import MAX_QUBITS, MIN_QUBITS, BvRequest, RunResponse

router = APIRouter(prefix="/bv", tags=["bv"])


@router.get("/secret")
def random_secret(n: int = Query(ge=MIN_QUBITS, le=MAX_QUBITS)) -> dict[str, str]:
    """Pick the hidden code quantumly: H on every qubit puts each in 50/50, one measurement reads n fair bits."""

    qc = QuantumCircuit(n, n)
    qc.h(range(n))
    qc.measure(range(n), range(n))
    result = AerSimulator().run(qc, shots=1, memory=True).result()
    return {"secret": result.get_memory()[0]}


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
