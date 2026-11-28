"""Melody Detective: the Quantum Fourier Transform game module (contract 1.2).

The player builds the QFT one layer at a time, then applies the final swaps and measures.

Qubit order is Qiskit's little-endian order: qubit 0 is the least significant bit of a basis index.
With all ``n`` layers and the swaps applied, a state ``sum_t a_t |t>`` becomes ``sum_y b_y |y>`` with

    b_y = 1/sqrt(N) * sum_t a_t * exp(2*pi*i * t * y / N),     N = 2**n

which is ``numpy.fft.ifft(a) * sqrt(N)``. The measured index ``y`` is the frequency bin (the "note").

A tune is a real signal, so its spectrum is mirrored: a note ``k`` shows up at both ``y = k`` and
``y = N - k``. Both count as finding note ``k`` (see :func:`fold`).

Functions the executor uses:

- :func:`prepare` the tune's state (input loading; never counted or noised)
- :func:`apply` the circuit fragment for one user operation
- :func:`is_correct` whether a measured bit string is one of the tune's notes
- :func:`meta` game facts for the UI
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from math import pi
from typing import Any

import numpy as np
from qiskit import QuantumCircuit
from qiskit.circuit.library import StatePreparation

OPS = ("qft_layer", "swap", "measure")

# A frequency bin counts as one of a recorded tune's notes when its strength is at least this
# fraction of the strongest bin (only used for voice samples; built-in tunes list their notes).
NOTE_THRESHOLD = 0.5


# --------------------------------------------------------------------------------------------
# The tune (hidden value)
# --------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Tune:
    """The hidden value of a QFT game.

    Exactly one of ``notes`` or ``samples`` is given:

    - ``notes``: frequency bins ``k`` with ``1 <= k < N/2``. The signal is ``sum_k cos(2*pi*k*t/N)``.
    - ``samples``: ``N`` real samples (a voice recording, already windowed and resampled).
    """

    notes: tuple[int, ...] | None = None
    samples: tuple[float, ...] | None = None


def parse_tune(hidden: Tune | Mapping[str, Any] | Sequence[int], n: int) -> Tune:
    """Accept a :class:`Tune`, ``{"notes": [...]}``, ``{"samples": [...]}`` or a plain list of notes.

    Raises ``ValueError`` for anything that cannot be a tune at ``n`` qubits.
    """
    size = 2**n
    if isinstance(hidden, Tune):
        tune = hidden
    elif isinstance(hidden, Mapping):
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

    assert tune.samples is not None
    if len(tune.samples) != size:
        raise ValueError(f"Voice samples must have exactly {size} values (N = 2^{n}), got {len(tune.samples)}.")
    if not np.all(np.isfinite(tune.samples)) or not np.any(tune.samples):
        raise ValueError("Voice samples must be finite and not all zero.")
    return tune


def signal(n: int, hidden: Tune | Mapping[str, Any] | Sequence[int]) -> np.ndarray:
    """The tune's real signal, ``N`` samples, before normalisation."""
    tune = parse_tune(hidden, n)
    if tune.samples is not None:
        return np.asarray(tune.samples, dtype=float)
    size = 2**n
    t = np.arange(size)
    return np.sum([np.cos(2 * pi * k * t / size) for k in tune.notes], axis=0)


def amplitudes(n: int, hidden: Tune | Mapping[str, Any] | Sequence[int]) -> np.ndarray:
    """The tune's signal normalised to a unit vector (the input state's amplitudes)."""
    x = signal(n, hidden)
    return x / np.linalg.norm(x)


def fold(y: int, n: int) -> int:
    """Map a measured frequency bin to its note: ``y`` and ``N - y`` are the same note."""
    size = 2**n
    y %= size
    return min(y, size - y)


def tune_notes(n: int, hidden: Tune | Mapping[str, Any] | Sequence[int]) -> tuple[int, ...]:
    """The notes that count as a correct answer.

    Built-in tunes: the listed notes. Voice samples: every folded bin whose DFT magnitude is at least
    ``NOTE_THRESHOLD`` of the strongest one (the pitch, and harmonics that are nearly as strong).
    """
    tune = parse_tune(hidden, n)
    if tune.notes is not None:
        return tune.notes
    size = 2**n
    spectrum = np.abs(np.fft.fft(np.asarray(tune.samples, dtype=float)))
    folded = np.zeros(size // 2 + 1)
    for y, magnitude in enumerate(spectrum):
        folded[fold(y, n)] = max(folded[fold(y, n)], magnitude)
    folded[0] = 0.0  # the constant (DC) part is not a note
    peak = folded.max()
    if peak == 0:
        return ()
    return tuple(int(k) for k in np.flatnonzero(folded >= NOTE_THRESHOLD * peak))


# --------------------------------------------------------------------------------------------
# Contract 1.2
# --------------------------------------------------------------------------------------------


def prepare(n: int, hidden: Tune | Mapping[str, Any] | Sequence[int]) -> QuantumCircuit:
    """Load the tune into the state. This is input loading: it is never counted or noised."""
    circuit = QuantumCircuit(n, name="tune")
    circuit.append(StatePreparation(amplitudes(n, hidden)), range(n))
    return circuit


def layer_qubit(layer: int, n: int) -> int:
    """The qubit a layer acts on: layer 0 is the most significant qubit (n - 1)."""
    return n - 1 - layer


def layer_circuit(layer: int, n: int) -> QuantumCircuit:
    """QFT layer ``layer`` (0-based): H on one qubit, then its controlled-phase gates.

    Layer ``L`` acts on qubit ``j = n - 1 - L``: ``H(j)``, then ``CP(pi / 2**(j - m))`` between ``j``
    and every lower qubit ``m = j - 1, ..., 0``.
    """
    if not 0 <= layer < n:
        raise ValueError(f"Layer {layer} does not exist: the QFT on {n} qubits has layers 0 to {n - 1}.")
    j = layer_qubit(layer, n)
    circuit = QuantumCircuit(n, name=f"qft_layer_{layer}")
    circuit.h(j)
    for m in reversed(range(j)):
        circuit.cp(pi / 2 ** (j - m), j, m)
    return circuit


def swap_circuit(n: int) -> QuantumCircuit:
    """The final swaps that reverse the qubit order."""
    circuit = QuantumCircuit(n, name="swap")
    for i in range(n // 2):
        circuit.swap(i, n - 1 - i)
    return circuit


def validate_ops(ops: Sequence[str], n: int) -> None:
    """Reject operation lists the game does not allow (the API turns ``ValueError`` into HTTP 422).

    Allowed: ``qft_layer`` at most ``n`` times, ``swap`` any number of times, ``measure`` only as the
    last operation, at most ``n + 2`` operations in total. Wrong but valid orders (swap before the
    layers, measuring after a partial QFT) are allowed: they are part of learning.
    """
    if len(ops) > max_ops(n):
        raise ValueError(f"Too many operations: at most {max_ops(n)} for {n} qubits.")
    for i, op in enumerate(ops):
        if op not in OPS:
            raise ValueError(f"Unknown operation {op!r}. Allowed: {', '.join(OPS)}.")
        if op == "measure" and i != len(ops) - 1:
            raise ValueError("'measure' must be the last operation.")
    if ops.count("qft_layer") > n:
        raise ValueError(f"The QFT on {n} qubits has only {n} layers.")


def apply(op: str, n: int, hidden: Any = None, prev_ops: Sequence[str] = ()) -> QuantumCircuit:
    """The circuit fragment for one user operation.

    ``prev_ops`` are the operations applied before this one. ``qft_layer`` needs them to know which
    layer comes next. ``measure`` returns an empty fragment: the executor adds the measurement.
    """
    if op == "qft_layer":
        return layer_circuit(prev_ops.count("qft_layer"), n)
    if op == "swap":
        return swap_circuit(n)
    if op == "measure":
        return QuantumCircuit(n, name="measure")
    raise ValueError(f"Unknown operation {op!r}. Allowed: {', '.join(OPS)}.")


def is_correct(bitstring: str, hidden: Tune | Mapping[str, Any] | Sequence[int], n: int | None = None) -> bool:
    """Whether a measured bit string (Qiskit order, most significant bit first) is one of the notes."""
    n = len(bitstring) if n is None else n
    return fold(int(bitstring, 2), n) in tune_notes(n, hidden)


def max_ops(n: int) -> int:
    """n layers + swap + measure."""
    return n + 2


def gate_count(n: int) -> dict[str, int]:
    """Gates in the full QFT (all layers + swaps): n H, n(n-1)/2 CP, floor(n/2) SWAP."""
    return {"h": n, "cp": n * (n - 1) // 2, "swap": n // 2}


def meta(n: int, hidden: Tune | Mapping[str, Any] | Sequence[int]) -> dict[str, Any]:
    """Game facts for the UI. Contains the notes: the UI must not show them before the result."""
    counts = gate_count(n)
    return {
        "n_layers": n,
        "max_ops": max_ops(n),
        "correct_order": ["qft_layer"] * n + ["swap", "measure"],
        "gates_per_layer": [1 + layer_qubit(layer, n) for layer in range(n)],
        "gate_count": counts,
        "total_gates": sum(counts.values()),
        "notes": list(tune_notes(n, hidden)),
        "mirrored": True,  # a real signal's note k also appears at N - k
    }
