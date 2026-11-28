
from typing import Any, Protocol, runtime_checkable

from qiskit import QuantumCircuit


@runtime_checkable
class GameModule(Protocol):
    """
    Shared interface for all Quantum Playground game modules.

    Each game (Grover, Bernstein-Vazirani, and QFT) must
    implement these four methods.

    The game module defines circuit construction.
    The shared executor handles simulation and measurement.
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
        op: Any,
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
            QuantumCircuit fragment compatible with n qubits.

        Note:
            This method must not execute the circuit or measure it.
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
