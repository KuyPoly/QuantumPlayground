
from typing import Any, Protocol, runtime_checkable

from qiskit import QuantumCircuit


@runtime_checkable
class GameModule(Protocol):
    """
    Shared interface for Quantum Playground game modules.

    Each game module (Grover, Bernstein-Vazirani, and QFT)
    must provide four module-level functions:

        prepare(n, hidden)
        apply(op, n, hidden)
        is_correct(bitstring, hidden)
        meta(n, hidden)

    The imported game module itself is passed to QiskitSimulator.
    No game class instance is required.
    """

    def prepare(
        self,
        n: int,
        hidden: Any,
    ) -> QuantumCircuit:
        """
        Build the initial quantum circuit.

        Args:
            n: Number of input qubits.
            hidden: Game-specific hidden value or input.

        Returns:
            Initial QuantumCircuit.
        """
        ...

    def apply(
        self,
        op: str,
        n: int,
        hidden: Any,
    ) -> QuantumCircuit:
        """
        Build a circuit fragment for one logical operation.

        Args:
            op: Operation selected by the user.
            n: Number of input qubits.
            hidden: Game-specific hidden value or input.

        Returns:
            QuantumCircuit fragment compatible with the initial circuit.

        Note:
            This function must not execute or measure the circuit.
        """
        ...

    def is_correct(
        self,
        bitstring: str,
        hidden: Any,
    ) -> bool:
        """
        Check whether a measurement result is correct.

        Args:
            bitstring: Measured bitstring.
            hidden: Game-specific hidden value or objective.

        Returns:
            True if the result satisfies the game's objective.
        """
        ...

    def meta(
        self,
        n: int,
        hidden: Any,
    ) -> dict[str, Any]:
        """
        Return mathematical and educational metadata.

        Args:
            n: Number of input qubits.
            hidden: Game-specific hidden value or input.

        Returns:
            JSON-serializable dictionary.
        """
        ...
