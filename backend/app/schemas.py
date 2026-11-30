from enum import Enum
from math import pi, sqrt
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator


MIN_QUBITS = 7
MAX_QUBITS = 10
DEFAULT_SHOTS = 1_024
MAX_SHOTS = 20_000


# Enums

class GameName(str, Enum):
    GROVER = "grover"
    BV = "bv"
    QFT = "qft"


class NoiseProfile(str, Enum):
    IDEAL = "ideal"
    LOW = "low-noise"
    NOISY = "noisy"
    IBM = "ibm-brisbane"
    CUSTOM = "custom"


class NoiseChannelType(str, Enum):
    BIT_FLIP = "bit-flip"
    PHASE_FLIP = "phase-flip"
    DEPOLARIZING = "depolarizing"
    READOUT = "readout"


class NoiseLevel(str, Enum):
    LOW = "low"
    HIGH = "high"
    IBM = "ibm"


class CircuitGateKind(str, Enum):
    GATE = "gate"
    ORACLE = "oracle"
    DIFFUSER = "diffuser"
    SWAP = "swap"
    MEASUREMENT = "measurement"
    QFT_LAYER = "qft_layer"


# Noise request/response models

class NoiseChannel(BaseModel):
    """A channel selected in a custom noise profile."""

    model_config = ConfigDict(extra="forbid")

    type: NoiseChannelType
    level: NoiseLevel


class NoiseSettings(BaseModel):
    """Noise profile requested by the client.

    `low` and `noisy` profiles use backend-defined illustrative parameters.
    `custom` uses the explicitly selected channels and levels.
    """

    model_config = ConfigDict(extra="forbid")

    profile: NoiseProfile = NoiseProfile.IDEAL
    channels: list[NoiseChannel] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_profile_channels(self) -> "NoiseSettings":
        if self.profile == NoiseProfile.IDEAL and self.channels:
            raise ValueError("The ideal profile cannot contain noise channels.")

        if self.profile in (NoiseProfile.LOW, NoiseProfile.NOISY, NoiseProfile.IBM) and self.channels:
            raise ValueError(
                "Preset profiles (low-noise, noisy, ibm-brisbane) use backend-defined channels; "
                "explicit channels are only accepted for the custom profile."
            )

        if self.profile == NoiseProfile.CUSTOM and not self.channels:
            raise ValueError("The custom profile requires at least one channel.")

        channel_types = [channel.type for channel in self.channels]
        if len(channel_types) != len(set(channel_types)):
            raise ValueError("Each noise channel can only be selected once.")

        return self


class NoiseInfo(BaseModel):
    """Effective noise configuration returned by the backend."""

    profile: NoiseProfile
    channels: list[NoiseChannel] = Field(default_factory=list)
    parameters: dict[str, Any] = Field(
        default_factory=dict,
        description="Actual illustrative error parameters used by the simulator.",
    )


# Request models

class RunRequest(BaseModel):
    """Fields shared by all algorithm endpoints.

    The client sends the complete ordered operation history on every request.
    """

    model_config = ConfigDict(extra="forbid")

    n_qubits: int = Field(
        default=MIN_QUBITS,
        ge=MIN_QUBITS,
        le=MAX_QUBITS,
        description="Number of algorithm qubits (7–10).",
    )
    ops: list[str] = Field(
        default_factory=list,
        description="Complete ordered list of user-applied operations so far.",
    )
    noise: NoiseSettings = Field(default_factory=NoiseSettings)
    shots: int = Field(default=DEFAULT_SHOTS, ge=1, le=MAX_SHOTS)
    include_classical: bool = True
    seed: int | None = Field(
        default=None,
        description="Optional random seed for reproducible simulation and tests.",
    )


class GroverRequest(RunRequest):
    """Treasure Hunt / Grover's search request."""

    target: int = Field(
        ge=0,
        description="Marked computational-basis state as an integer index.",
    )

    @model_validator(mode="after")
    def validate_grover_request(self) -> "GroverRequest":
        state_count = 2 ** self.n_qubits

        if self.target >= state_count:
            raise ValueError(
                f"target must be between 0 and {state_count - 1} "
                f"for {self.n_qubits} qubits."
            )

        allowed_ops = {"oracle", "diffuser", "measure"}
        unknown_ops = set(self.ops) - allowed_ops
        if unknown_ops:
            raise ValueError(
                f"Unsupported Grover operation(s): {sorted(unknown_ops)}."
            )

        # Requirements define the limit as 3 × optimal rounds × 2.
        optimal_rounds = max(1, int((pi / 4) * sqrt(state_count)))
        max_ops = 3 * optimal_rounds * 2
        if len(self.ops) > max_ops:
            raise ValueError(
                f"Grover accepts at most {max_ops} operations for "
                f"{self.n_qubits} qubits."
            )

        return self


class BvRequest(RunRequest):
    """Secret Code / Bernstein–Vazirani request."""

    secret: str = Field(
        pattern=r"^[01]+$",
        description="Hidden BV bit string, with one bit per algorithm qubit.",
    )

    @model_validator(mode="after")
    def validate_bv_request(self) -> "BvRequest":
        if len(self.secret) != self.n_qubits:
            raise ValueError("secret length must equal n_qubits.")

        allowed_ops = {"h_all", "oracle", "measure"}
        unknown_ops = set(self.ops) - allowed_ops
        if unknown_ops:
            raise ValueError(
                f"Unsupported BV operation(s): {sorted(unknown_ops)}."
            )

        if len(self.ops) > 10:
            raise ValueError("BV accepts at most 10 operations.")

        return self


class QftNotes(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notes: list[StrictInt] = Field(min_length=1)


class QftSamples(BaseModel):
    model_config = ConfigDict(extra="forbid")

    samples: list[float] = Field(min_length=1)


class QftRequest(RunRequest):
    """Melody Detective / Quantum Fourier Transform request."""

    tune: QftNotes | QftSamples | list[float] = Field(
        description="Frequency bins as {notes: [...]}, or 2^n real samples as {samples: [...]} or a plain array.",
    )
    classical_algorithm: Literal["dft", "fft"] = "dft"
    seed: int | None = Field(default=None, ge=0, le=2**63 - 1)

    @field_validator("noise", mode="before")
    @classmethod
    def accept_low_noise_alias(cls, value: Any) -> Any:
        if isinstance(value, dict) and value.get("profile") == "low":
            return {**value, "profile": "low-noise"}
        return value


# Per-step and final simulation results

class StepResult(BaseModel):
    """Ideal probability distribution after one user operation."""

    op: str
    probabilities: list[float] = Field(
        description="Ideal probability for each computational-basis state.",
    )


class IdealMeasurementResult(BaseModel):
    """Ideal final state probabilities and sampled measurement counts."""

    probabilities: list[float]
    counts: dict[str, int]


class NoisyMeasurementResult(BaseModel):
    """Noisy final measurement counts.

    Noisy per-step probabilities are intentionally not returned.
    """

    counts: dict[str, int]
    success_rate: float | None = Field(default=None, ge=0.0, le=1.0)


class FinalResult(BaseModel):
    """Final measurement results. None until measurement is requested."""

    ideal: IdealMeasurementResult | None = None
    noisy: NoisyMeasurementResult | None = None


class SuccessRate(BaseModel):
    """Fraction of measurement shots that produced a correct answer."""

    ideal: float | None = Field(default=None, ge=0.0, le=1.0)
    noisy: float | None = Field(default=None, ge=0.0, le=1.0)


class ClassicalResult(BaseModel):
    """Result from the classical competitor."""

    answer: str
    steps: int = Field(ge=0)


# Circuit diagram models (for frontend rendering)

class CircuitGate(BaseModel):
    """A visual gate or grouped logical operation.
    `qubits` identifies the wires occupied by the visual block.
    `controls` optionally identifies control wires for controlled gates.
    """

    id: str
    label: str
    kind: CircuitGateKind
    qubits: list[int] = Field(min_length=1)
    controls: list[int] = Field(default_factory=list)


class CircuitColumn(BaseModel):
    """A vertical column in the circuit diagram."""

    index: int = Field(ge=0)
    label: str
    gates: list[CircuitGate] = Field(default_factory=list)


class CircuitDiagram(BaseModel):
    """Logical circuit layout consumed by the frontend. This is presentation metadata, not a substitute for the Qiskit circuit.
    """

    qubit_labels: list[str]
    columns: list[CircuitColumn]
    active_column: int | None = Field(default=None, ge=0)


class CircuitInfo(BaseModel):
    """Circuit statistics plus a frontend-friendly logical diagram."""

    depth: int = Field(ge=0)
    gate_counts: dict[str, int] = Field(default_factory=dict)
    num_qubits: int = Field(ge=1)
    diagram: CircuitDiagram


# Unified response

class RunResponse(BaseModel):
    """Response shared by all game endpoints."""

    steps: list[StepResult]
    final: FinalResult
    success_rate: SuccessRate
    answer: str | None = None
    classical: ClassicalResult | None = None
    noise: NoiseInfo
    circuit: CircuitInfo
    meta: dict[str, Any] = Field(
        default_factory=dict,
        description=(
            "Algorithm-specific values for the maths/explanation panel."
        ),
    )
