"""POST /api/qft: Quantum Fourier Transform."""

from fastapi import APIRouter, HTTPException

from backend.app.engine.games import qft
from app.engine.classical import dft_classical, fft_classical
from app.engine.qiskit_sim import QiskitSimulator

from app.schemas import QftRequest, RunResponse

router = APIRouter(prefix="/qft", tags=["qft"])


@router.post("", response_model=RunResponse)
def run_qft(request: QftRequest) -> RunResponse:
    """Run the player's QFT operations and the selected classical competitor."""
    n = request.n_qubits
    hidden = {"samples": request.tune} if isinstance(request.tune, list) else request.tune.model_dump()
    try:
        qft.validate_ops(request.ops, n)
        tune = qft.parse_tune(hidden, n)
        if tune.samples is not None:
            if all(sample == tune.samples[0] for sample in tune.samples):
                raise ValueError("Voice samples must contain a nonconstant signal.")
            # Scaling leaves the normalized quantum state and its frequency bins unchanged.
            scale = max(map(abs, tune.samples))
            tune = qft.Tune(samples=tuple(sample / scale for sample in tune.samples))
        result = QiskitSimulator().execute(
            game=qft,
            n=n,
            hidden=tune,
            operations=request.ops,
            shots=request.shots,
            noise_settings=request.noise,
            seed=request.seed,
            apply_with_history=qft.apply,
        )
        if result["final"]["ideal"] is None:
            result["meta"].pop("notes")
        else:
            result["steps"].append({
                "op": "measure",
                "probabilities": result["final"]["ideal"]["probabilities"],
            })
        if request.include_classical:
            competitor = dft_classical if request.classical_algorithm == "dft" else fft_classical
            result["classical"] = competitor(qft.signal(n, tune).tolist(), ignore_dc=True)
        return RunResponse(**result)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
