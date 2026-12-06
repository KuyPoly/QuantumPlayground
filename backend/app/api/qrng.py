"""GET /api/random: a random whole number from a quantum circuit (used for the Grover treasure and the QFT tune)."""

from fastapi import APIRouter, Query
from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator

from app.schemas import MAX_QUBITS

router = APIRouter(prefix="/random", tags=["random"])


def quantum_int(max_value: int) -> int:
    """Random whole number in [0, max_value): H on every qubit puts each in 50/50, one measurement reads the bits.

    If max_value is not a power of 2 (5 QFT tunes need 3 qubits, so 8 outcomes), a result that is too big
    is thrown away and the circuit runs again, so every allowed number stays equally likely.
    """

    n = max(1, (max_value - 1).bit_length())
    qc = QuantumCircuit(n, n)
    qc.h(range(n))
    qc.measure(range(n), range(n))
    sim = AerSimulator()
    while True:
        value = int(sim.run(qc, shots=1, memory=True).result().get_memory()[0], 2)
        if value < max_value:
            return value


@router.get("")
def random_int(max_value: int = Query(ge=2, le=2**MAX_QUBITS)) -> dict[str, int]:
    """Random number in [0, max_value), e.g. max_value=128 picks one of 128 chests."""

    return {"value": quantum_int(max_value)}
