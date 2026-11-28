"""Treasure Hunt: Grover's search circuits (game module, contract 1.2 in backlog.md).

The hidden value is the target index t in [0, 2^n). Qiskit is little-endian: qubit i holds bit i of t,
so a measured bitstring (qubit 0 rightmost) read as binary gives the index directly.
"""

from math import asin, floor, pi, sqrt

from qiskit import QuantumCircuit

OPS = ("oracle", "diffuser", "measure")


def _check(n: int, hidden: int) -> None:
    if n < 2:
        raise ValueError("Grover needs at least 2 qubits.")
    if not 0 <= hidden < 2**n:
        raise ValueError(f"Target must be in 0..{2**n - 1}, got {hidden}.")


def _mcz(qc: QuantumCircuit, n: int) -> None:
    """Phase flip of |11...1>: multi-controlled Z built as H · MCX · H on the last qubit."""
    qc.h(n - 1)
    qc.mcx(list(range(n - 1)), n - 1)
    qc.h(n - 1)


def prepare(n: int, hidden: int) -> QuantumCircuit:
    """Equal superposition: H on every qubit. Never counted or noised."""
    _check(n, hidden)
    qc = QuantumCircuit(n, name="prepare")
    qc.h(range(n))
    return qc


def apply(op: str, n: int, hidden: int) -> QuantumCircuit:
    """Circuit fragment for one user operation."""
    _check(n, hidden)
    qc = QuantumCircuit(n, name=op)
    zeros = [q for q in range(n) if not (hidden >> q) & 1]

    if op == "oracle":
        # Flip the sign of |t> only: map |t> to |11...1>, phase-flip it, map back.
        if zeros:
            qc.x(zeros)
        _mcz(qc, n)
        if zeros:
            qc.x(zeros)
    elif op == "diffuser":
        # Inversion about the mean, 2|s><s| - I (up to a global phase of -1).
        qc.h(range(n))
        qc.x(range(n))
        _mcz(qc, n)
        qc.x(range(n))
        qc.h(range(n))
    elif op == "measure":
        pass  # no gates: the executor measures the final state with shots
    else:
        raise ValueError(f"Unknown Grover operation {op!r}; allowed: {', '.join(OPS)}.")
    return qc


def is_correct(bitstring: str, hidden: int) -> bool:
    """True when the measured bitstring is the target."""
    return int(bitstring.replace(" ", ""), 2) == hidden


def meta(n: int, hidden: int) -> dict:
    """Game facts for the UI: N, θ, optimal rounds, and the op limit from requirements 3.2."""
    _check(n, hidden)
    size = 2**n
    theta = asin(1 / sqrt(size))
    optimal = floor(pi / (4 * theta))
    return {
        "N": size,
        "theta": theta,
        "theta_deg": theta * 180 / pi,
        "optimal_rounds": optimal,
        "max_ops": 3 * optimal * 2,
    }
