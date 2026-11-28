from typing import Any
from qiskit import QuantumCircuit


class ExampleGame:
    """
    Example implementation of the GameModule interface.

    This is only for testing the module structure.
    """

    def prepare(self, n: int, hidden: Any) -> QuantumCircuit:
        """Create the initial circuit."""
        circuit = QuantumCircuit(n)
        return circuit

    def apply(self, op: Any, n: int, hidden: Any) -> QuantumCircuit:
        """Create a circuit fragment for the requested operation."""
        circuit = QuantumCircuit(n)

        if op == "hadamard":
            circuit.h(range(n))

        elif op == "x":
            circuit.x(0)

        else:
            raise ValueError(f"Unsupported operation: {op}")

        return circuit

    def is_correct(self, bitstring: str, hidden: Any) -> bool:
        """Check whether the measured result matches the expected answer."""
        return bitstring == str(hidden)

    def meta(self, n: int, hidden: Any) -> dict[str, Any]:
        """Return educational information about the algorithm."""
        return {
            "algorithm": "Example",
            "num_qubits": n,
            "hidden_value": str(hidden),
            "description": "A simple example module for testing."
        }