"""Pydantic request/response models shared by the API routes."""

from enum import Enum

from pydantic import BaseModel, Field

MIN_QUBITS = 7
MAX_QUBITS = 10


class NoiseType(str, Enum):
    none = "none"
    bit_flip = "bit-flip"
    phase_flip = "phase-flip"
    depolarizing = "depolarizing"
    readout = "readout"


class NoiseSettings(BaseModel):
    type: NoiseType = NoiseType.none
    strength: float = Field(0.05, ge=0.0, le=0.5, description="Error probability per qubit per layer.")


class RunRequest(BaseModel):
    """Fields every algorithm run accepts."""

    n_qubits: int = Field(7, ge=MIN_QUBITS, le=MAX_QUBITS)
    noise: NoiseSettings = NoiseSettings()
    shots: int = Field(1024, ge=1, le=100_000)
    seed: int | None = None


class GroverRequest(RunRequest):
    marked: list[int] = Field(default_factory=list, description="Marked basis states. Empty = pick one at random.")
    iterations: int | None = Field(None, ge=0, description="Grover rounds. None = optimal.")


class BvRequest(RunRequest):
    secret: str | None = Field(None, pattern="^[01]+$", description="Hidden bit string. None = random.")


class QftRequest(RunRequest):
    signal: list[float] | None = Field(None, description="Input amplitudes (length 2^n). None = built-in tune.")


class RunResponse(BaseModel):
    """Fields every algorithm run returns."""

    n_qubits: int
    probabilities: list[float]
    histogram: dict[str, int]
    quantum_queries: int
    classical_queries: int
