"""Melody Detective: Quantum Fourier Transform circuits (game module, contract 1.2 in backlog.md).

The hidden value is the tune: built-in notes {"notes": [k, ...]} with 1 <= k < N/2, or a voice recording
{"samples": [...]} with N = 2^n values. Qiskit is little-endian, so a measured bitstring read as binary
gives the frequency bin y directly. A real tune's spectrum is mirrored: bins y and N - y are the same note.
"""

from dataclasses import dataclass
from math import pi

import numpy as np
from qiskit import QuantumCircuit
from qiskit.circuit.library import StatePreparation

OPS = ("qft_layer", "swap", "measure")

# A voice recording's notes are the bins at least this strong compared to the strongest one.
NOTE_THRESHOLD = 0.5


@dataclass(frozen=True)
class Tune:
    """The hidden value: exactly one of notes (built-in tune) or samples (voice recording)."""

    notes: tuple[int, ...] | None = None
    samples: tuple[float, ...] | None = None


def parse_tune(hidden, n: int) -> Tune:
    """Accept a Tune, {"notes": [...]}, {"samples": [...]} or a plain list of notes."""
    size = 2**n
    if isinstance(hidden, Tune):
        tune = hidden
    elif isinstance(hidden, dict):
        notes, samples = hidden.get("notes"), hidden.get("samples")
        if (notes is None) == (samples is None):
            raise ValueError("A tune needs exactly one of 'notes' or 'samples'.")
        tune = Tune(
            notes=None if notes is None else tuple(int(k) for k in notes),
            samples=None if samples is None else tuple(float(x) for x in samples),
        )
    else:
        tune = Tune(notes=tuple(int(k) for k in hidden))

    if tune.notes is not None:
        if not tune.notes:
            raise ValueError("A tune needs at least one note.")
        for k in tune.notes:
            if not 1 <= k < size // 2:
                raise ValueError(f"Note {k} is out of range: notes must be between 1 and {size // 2 - 1}.")
        return Tune(notes=tuple(sorted(set(tune.notes))))

    if len(tune.samples) != size:
        raise ValueError(f"Voice samples must have exactly {size} values (N = 2^{n}), got {len(tune.samples)}.")
    if not np.all(np.isfinite(tune.samples)) or not np.any(tune.samples):
        raise ValueError("Voice samples must be finite and not all zero.")
    return tune


def _check(n: int, hidden) -> Tune:
    if n < 1:
        raise ValueError("QFT needs at least 1 qubit.")
    return parse_tune(hidden, n)


# ---------- The tune ----------


def signal(n: int, hidden) -> np.ndarray:
    """The tune's real signal, N samples: the voice samples, or the sum of cos(2*pi*k*t/N) over the notes."""
    tune = _check(n, hidden)
    if tune.samples is not None:
        return np.asarray(tune.samples, dtype=float)
    t = np.arange(2**n)
    return np.sum([np.cos(2 * pi * k * t / 2**n) for k in tune.notes], axis=0)


def amplitudes(n: int, hidden) -> np.ndarray:
    """The tune's signal normalised to a unit vector (the input state)."""
    x = signal(n, hidden)
    return x / np.linalg.norm(x)


def fold(y: int, n: int) -> int:
    """Map a measured frequency bin to its note: y and N - y are the same note."""
    size = 2**n
    y %= size
    return min(y, size - y)


def tune_notes(n: int, hidden) -> tuple[int, ...]:
    """The notes that count as correct: the listed notes, or a recording's strongest bins (see NOTE_THRESHOLD)."""
    tune = _check(n, hidden)
    if tune.notes is not None:
        return tune.notes
    spectrum = np.abs(np.fft.fft(np.asarray(tune.samples, dtype=float)))
    folded = np.zeros(2 ** (n - 1) + 1)
    for y, magnitude in enumerate(spectrum):
        folded[fold(y, n)] = max(folded[fold(y, n)], magnitude)
    folded[0] = 0.0  # the constant (DC) part is not a note
    if folded.max() == 0:
        return ()
    return tuple(int(k) for k in np.flatnonzero(folded >= NOTE_THRESHOLD * folded.max()))


# ---------- Circuit pieces ----------


def correct_order(n: int) -> list[str]:
    """Every layer, then the swaps, then measure."""
    return ["qft_layer"] * n + ["swap", "measure"]


def _layer_qubit(layer: int, n: int) -> int:
    """Layer 0 acts on the most significant qubit (n - 1)."""
    return n - 1 - layer


def layer_circuit(layer: int, n: int) -> QuantumCircuit:
    """QFT layer L (0-based) on qubit j = n - 1 - L: H(j), then CP(pi / 2^(j - m)) to every lower qubit m."""
    if not 0 <= layer < n:
        raise ValueError(f"Layer {layer} does not exist: the QFT on {n} qubits has layers 0 to {n - 1}.")
    j = _layer_qubit(layer, n)
    qc = QuantumCircuit(n, name="qft_layer")
    qc.h(j)
    for m in reversed(range(j)):
        qc.cp(pi / 2 ** (j - m), j, m)
    return qc


def swap_circuit(n: int) -> QuantumCircuit:
    """The final swaps that reverse the qubit order."""
    qc = QuantumCircuit(n, name="swap")
    for i in range(n // 2):
        qc.swap(i, n - 1 - i)
    return qc


def gate_count(n: int) -> dict[str, int]:
    """Gates in the full QFT: n H, n(n-1)/2 CP, floor(n/2) SWAP."""
    return {"h": n, "cp": n * (n - 1) // 2, "swap": n // 2}


def max_ops(n: int) -> int:
    """n layers + swap + measure (requirements 3.2)."""
    return n + 2


def validate_ops(ops: list[str], n: int) -> None:
    """Reject op lists the game does not allow (the API turns ValueError into HTTP 422).

    At most n layers, measure only last, at most n + 2 ops. Wrong but valid orders (swap first,
    measuring a partial QFT) are allowed: they are part of learning.
    """
    if len(ops) > max_ops(n):
        raise ValueError(f"Too many operations: at most {max_ops(n)} for {n} qubits.")
    for i, op in enumerate(ops):
        if op not in OPS:
            raise ValueError(f"Unknown QFT operation {op!r}; allowed: {', '.join(OPS)}.")
        if op == "measure" and i != len(ops) - 1:
            raise ValueError("'measure' must be the last operation.")
    if ops.count("qft_layer") > n:
        raise ValueError(f"The QFT on {n} qubits has only {n} layers.")


# ---------- Contract 1.2 ----------


def prepare(n: int, hidden) -> QuantumCircuit:
    """Load the tune into the state. This is input loading: never counted or noised."""
    qc = QuantumCircuit(n, name="prepare")
    qc.append(StatePreparation(amplitudes(n, hidden)), range(n))
    return qc


def apply(op: str, n: int, hidden=None, prev_ops: list[str] = ()) -> QuantumCircuit:
    """Circuit fragment for one user operation.

    Unlike Grover and BV, each qft_layer is different (layer 1, 2, 3 ...), so this also takes the ops
    applied before it (prev_ops) to know which layer comes next. The executor passes them in.
    """
    if op == "qft_layer":
        qc = layer_circuit(list(prev_ops).count("qft_layer"), n)
    elif op == "swap":
        qc = swap_circuit(n)
    elif op == "measure":
        qc = QuantumCircuit(n, name="measure")  # no gates: the executor measures the final state with shots
    else:
        raise ValueError(f"Unknown QFT operation {op!r}; allowed: {', '.join(OPS)}.")
    return qc


def is_correct(bitstring: str, hidden) -> bool:
    """True when the measured bin (or its mirror) is one of the tune's notes."""
    bits = bitstring.replace(" ", "")
    n = len(bits)
    return fold(int(bits, 2), n) in tune_notes(n, hidden)


def meta(n: int, hidden) -> dict:
    """Game facts for the UI. Contains the notes: the API removes them until the player measures."""
    counts = gate_count(n)
    return {
        "N": 2**n,
        "n_layers": n,
        "max_ops": max_ops(n),
        "correct_order": correct_order(n),
        "gates_per_layer": [1 + _layer_qubit(layer, n) for layer in range(n)],
        "gate_count": counts,
        "total_gates": sum(counts.values()),
        "notes": list(tune_notes(n, hidden)),
        "mirrored": True,  # a real signal's note k also appears at N - k
    }
