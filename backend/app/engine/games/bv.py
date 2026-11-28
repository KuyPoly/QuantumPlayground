"""Secret Code: Bernstein-Vazirani circuits (game module, contract 1.2 in backlog.md).

The hidden value is the secret bit string s, written the way Qiskit prints results:
qubit 0 is the rightmost character. That way a measured bitstring equals s directly.

Qubits 0..n-1 are the answer register, qubit n is the ancilla (kept in |->).
"""

from qiskit import QuantumCircuit

OPS = ("h_all", "oracle", "measure")
CORRECT_ORDER = ["h_all", "oracle", "h_all", "measure"]


def _check(n: int, secret: str) -> None:
    if n < 1:
        raise ValueError("BV needs at least 1 qubit.")
    if len(secret) != n or set(secret) - {"0", "1"}:
        raise ValueError(f"Secret must be {n} bits of 0/1, got {secret!r}.")


def _ones(secret: str) -> list[int]:
    """Qubits whose secret bit is 1 (secret[-1] belongs to qubit 0)."""
    return [q for q, bit in enumerate(reversed(secret)) if bit == "1"]


def prepare(n: int, secret: str) -> QuantumCircuit:
    """Inputs stay |0>, ancilla goes to |-> so the oracle kicks a phase back. Never counted or noised."""
    _check(n, secret)
    qc = QuantumCircuit(n + 1, name="prepare")
    qc.x(n)
    qc.h(n)
    return qc


def apply(op: str, n: int, secret: str) -> QuantumCircuit:
    """Circuit fragment for one user operation. Any order is allowed; wrong ones just give wrong answers."""
    _check(n, secret)
    qc = QuantumCircuit(n + 1, name=op)

    if op == "h_all":
        qc.h(range(n))  # answer register only, the ancilla stays in |->
    elif op == "oracle":
        # f(x) = s.x mod 2: one CNOT into the ancilla for every 1 in the secret.
        for q in _ones(secret):
            qc.cx(q, n)
    elif op == "measure":
        pass  # no gates: the executor measures the final state with shots
    else:
        raise ValueError(f"Unknown BV operation {op!r}; allowed: {', '.join(OPS)}.")
    return qc


def is_correct(bitstring: str, secret: str) -> bool:
    """True when the measured bitstring is the secret."""
    return bitstring.replace(" ", "") == secret


def meta(n: int, secret: str) -> dict:
    """Game facts for the UI. measurement_qubits keeps the ancilla out of results (executor strips it)."""
    _check(n, secret)
    return {
        "N": 2**n,
        "correct_order": CORRECT_ORDER,
        "classical_queries": n,
        "quantum_queries": 1,
        "max_ops": 10,  # requirements 3.2
        "measurement_qubits": list(range(n)),
    }
