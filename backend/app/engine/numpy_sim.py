
"""Independent NumPy state-vector simulator for Quantum Playground.

This module is intended for reference calculations and tests.

Qubit ordering follows Qiskit:
- Qubit 0 is the least-significant bit.
- State index i represents computational basis state |i>.
"""

from __future__ import annotations

import math
from typing import Any

import numpy as np


class NumpySimulator:
    """Small state-vector simulator implemented using NumPy."""

    TOLERANCE = 1e-10

    # ---------------------------------------------------------
    # STATE INITIALIZATION
    # ---------------------------------------------------------

    @staticmethod
    def zero_state(n_qubits: int) -> np.ndarray:
        """Create |00...0>."""
        if n_qubits < 1:
            raise ValueError("At least one qubit is required.")

        state = np.zeros(2**n_qubits, dtype=np.complex128)
        state[0] = 1.0

        return state

    @staticmethod
    def basis_state(n_qubits: int, index: int) -> np.ndarray:
        """Create a computational basis state |index>."""
        if n_qubits < 1:
            raise ValueError("At least one qubit is required.")

        if not 0 <= index < 2**n_qubits:
            raise ValueError("Basis-state index is outside the register.")

        state = np.zeros(2**n_qubits, dtype=np.complex128)
        state[index] = 1.0

        return state

    @staticmethod
    def amplitude_state(
        amplitudes: list[complex] | np.ndarray,
        n_qubits: int,
    ) -> np.ndarray:
        """Create a normalized state from an amplitude vector.

        The vector must contain exactly 2**n_qubits amplitudes.
        """
        state = np.asarray(amplitudes, dtype=np.complex128)

        if n_qubits < 1:
            raise ValueError("At least one qubit is required.")

        if state.ndim != 1 or len(state) != 2**n_qubits:
            raise ValueError(
                f"Expected {2**n_qubits} amplitudes for {n_qubits} qubits."
            )

        norm = np.linalg.norm(state)

        if norm < NumpySimulator.TOLERANCE:
            raise ValueError("The state vector cannot be zero.")

        return state / norm

    @staticmethod
    def validate_state(
        state: np.ndarray,
        n_qubits: int,
    ) -> np.ndarray:
        """Validate a state vector without changing its normalization."""
        state = np.asarray(state, dtype=np.complex128)

        if state.ndim != 1 or len(state) != 2**n_qubits:
            raise ValueError("Invalid state-vector size.")

        if not np.isclose(
            np.linalg.norm(state),
            1.0,
            atol=NumpySimulator.TOLERANCE,
        ):
            raise ValueError("State vector must be normalized.")

        return state.copy()

    # ---------------------------------------------------------
    # PROBABILITIES
    # ---------------------------------------------------------

    @staticmethod
    def probabilities(state: np.ndarray) -> list[float]:
        """Calculate measurement probabilities from amplitudes."""
        probabilities = np.abs(state) ** 2

        return probabilities.astype(float).tolist()

    # ---------------------------------------------------------
    # BASIC QUANTUM GATES
    # ---------------------------------------------------------

    @staticmethod
    def apply_x(
        state: np.ndarray,
        n_qubits: int,
        target: int,
    ) -> np.ndarray:
        """Apply Pauli-X to one qubit."""
        NumpySimulator._check_qubit(n_qubits, target)

        result = state.copy()
        mask = 1 << target

        for index in range(len(state)):
            if not (index & mask):
                other = index | mask

                result[index] = state[other]
                result[other] = state[index]

        return result

    @staticmethod
    def apply_h(
        state: np.ndarray,
        n_qubits: int,
        target: int,
    ) -> np.ndarray:
        """Apply Hadamard to one qubit."""
        NumpySimulator._check_qubit(n_qubits, target)

        result = state.copy()
        mask = 1 << target
        scale = 1 / math.sqrt(2)

        for index in range(len(state)):
            if not (index & mask):
                other = index | mask

                a = state[index]
                b = state[other]

                result[index] = (a + b) * scale
                result[other] = (a - b) * scale

        return result

    @staticmethod
    def apply_h_all(
        state: np.ndarray,
        n_qubits: int,
    ) -> np.ndarray:
        """Apply Hadamard to every qubit."""
        result = state.copy()

        for qubit in range(n_qubits):
            result = NumpySimulator.apply_h(
                result,
                n_qubits,
                qubit,
            )

        return result

    @staticmethod
    def apply_controlled_phase(
        state: np.ndarray,
        n_qubits: int,
        control: int,
        target: int,
        angle: float,
    ) -> np.ndarray:
        """Apply controlled phase: diag(1, 1, 1, exp(i * angle))."""
        NumpySimulator._check_qubit(n_qubits, control)
        NumpySimulator._check_qubit(n_qubits, target)

        if control == target:
            raise ValueError("Control and target must be different qubits.")

        result = state.copy()
        phase = np.exp(1j * angle)

        control_mask = 1 << control
        target_mask = 1 << target

        for index in range(len(state)):
            if (index & control_mask) and (index & target_mask):
                result[index] *= phase

        return result

    @staticmethod
    def apply_swap(
        state: np.ndarray,
        n_qubits: int,
        first: int,
        second: int,
    ) -> np.ndarray:
        """Swap the states of two qubits."""
        NumpySimulator._check_qubit(n_qubits, first)
        NumpySimulator._check_qubit(n_qubits, second)

        if first == second:
            return state.copy()

        result = state.copy()

        first_mask = 1 << first
        second_mask = 1 << second

        for index in range(len(state)):
            first_bit = bool(index & first_mask)
            second_bit = bool(index & second_mask)

            if first_bit != second_bit:
                swapped = index ^ first_mask ^ second_mask

                if index < swapped:
                    result[index] = state[swapped]
                    result[swapped] = state[index]

        return result

    @staticmethod
    def _check_qubit(n_qubits: int, qubit: int) -> None:
        if not isinstance(qubit, int) or isinstance(qubit, bool):
            raise TypeError("Qubit index must be an integer.")

        if not 0 <= qubit < n_qubits:
            raise ValueError(f"Invalid qubit index: {qubit}")

    # ---------------------------------------------------------
    # GROVER
    # ---------------------------------------------------------

    @staticmethod
    def grover_oracle(
        state: np.ndarray,
        target: int,
    ) -> np.ndarray:
        """Flip the phase of the marked target state."""
        if not 0 <= target < len(state):
            raise ValueError("Invalid Grover target.")

        result = state.copy()
        result[target] *= -1

        return result

    @staticmethod
    def grover_diffuser(state: np.ndarray) -> np.ndarray:
        """Apply the Grover diffusion operator.

        D = 2|s><s| - I

        This reflects amplitudes around their mean.
        """
        mean = np.mean(state)

        return 2 * mean - state

    @staticmethod
    def simulate_grover(
        n_qubits: int,
        target: int,
        operations: list[str],
    ) -> dict[str, Any]:
        """Simulate Grover operations and return every step."""
        if n_qubits < 2:
            raise ValueError("Grover requires at least two qubits.")

        if not 0 <= target < 2**n_qubits:
            raise ValueError("Invalid Grover target.")

        state = NumpySimulator.zero_state(n_qubits)

        # Match grover.py: prepare equal superposition.
        state = NumpySimulator.apply_h_all(state, n_qubits)

        steps = []
        measured = False

        for operation in operations:
            if operation == "measure":
                if measured:
                    raise ValueError("Measurement can only occur once.")

                measured = True
                continue

            if measured:
                raise ValueError("No operations are allowed after measurement.")

            if operation == "oracle":
                state = NumpySimulator.grover_oracle(state, target)

            elif operation == "diffuser":
                state = NumpySimulator.grover_diffuser(state)

            else:
                raise ValueError(f"Unknown Grover operation: {operation}")

            steps.append({
                "op": operation,
                "probabilities": NumpySimulator.probabilities(state),
            })

        return {
            "steps": steps,
            "final_probabilities": NumpySimulator.probabilities(state),
            "state": state,
        }

    # ---------------------------------------------------------
    # BERNSTEIN-VAZIRANI
    # ---------------------------------------------------------

    @staticmethod
    def bv_oracle(
        state: np.ndarray,
        secret: str,
    ) -> np.ndarray:
        """Apply the BV phase oracle to the answer register.

        The phase is flipped when x dot secret is odd.
        """
        if not secret or set(secret) - {"0", "1"}:
            raise ValueError("Secret must be a non-empty binary string.")

        if len(state) != 2 ** len(secret):
            raise ValueError("Secret length does not match the state register.")

        secret_value = int(secret, 2)
        result = state.copy()

        for index in range(len(state)):
            parity = (index & secret_value).bit_count() % 2

            if parity:
                result[index] *= -1

        return result

    @staticmethod
    def simulate_bv(
        n_qubits: int,
        secret: str,
        operations: list[str],
    ) -> dict[str, Any]:
        """Simulate BV on the answer register.

        The ancilla is omitted because it remains in |-> and the
        Qiskit executor measures only the answer register.
        """
        if n_qubits < 1:
            raise ValueError("BV requires at least one qubit.")

        if len(secret) != n_qubits or set(secret) - {"0", "1"}:
            raise ValueError("Secret length must equal n_qubits.")

        state = NumpySimulator.zero_state(n_qubits)

        steps = []
        measured = False

        for operation in operations:
            if operation == "measure":
                if measured:
                    raise ValueError("Measurement can only occur once.")

                measured = True
                continue

            if measured:
                raise ValueError("No operations are allowed after measurement.")

            if operation == "h_all":
                state = NumpySimulator.apply_h_all(state, n_qubits)

            elif operation == "oracle":
                state = NumpySimulator.bv_oracle(state, secret)

            else:
                raise ValueError(f"Unknown BV operation: {operation}")

            steps.append({
                "op": operation,
                "probabilities": NumpySimulator.probabilities(state),
            })

        return {
            "steps": steps,
            "final_probabilities": NumpySimulator.probabilities(state),
            "state": state,
        }

    # ---------------------------------------------------------
    # QUANTUM FOURIER TRANSFORM
    # ---------------------------------------------------------

    @staticmethod
    def qft_layer(
        state: np.ndarray,
        n_qubits: int,
    ) -> np.ndarray:
        """Apply the QFT gate layer, without final bit-reversal swaps.

        The separate 'swap' operation allows the frontend to expose
        the final qubit swaps as a user-controlled operation.
        """
        result = state.copy()

        # QFT circuit using little-endian qubit ordering.
        for target in range(n_qubits):
            result = NumpySimulator.apply_h(
                result,
                n_qubits,
                target,
            )

            for control in range(target + 1, n_qubits):
                angle = math.pi / (2 ** (control - target))

                result = NumpySimulator.apply_controlled_phase(
                    result,
                    n_qubits,
                    control,
                    target,
                    angle,
                )

        return result

    @staticmethod
    def qft_swaps(
        state: np.ndarray,
        n_qubits: int,
    ) -> np.ndarray:
        """Apply the final bit-reversal swaps of the QFT circuit."""
        result = state.copy()

        for qubit in range(n_qubits // 2):
            opposite = n_qubits - qubit - 1

            result = NumpySimulator.apply_swap(
                result,
                n_qubits,
                qubit,
                opposite,
            )

        return result

    @staticmethod
    def simulate_qft(
        initial_state: np.ndarray,
        n_qubits: int,
        operations: list[str],
    ) -> dict[str, Any]:
        """Simulate QFT operations on an already prepared state vector.

        The caller is responsible for encoding the tune into the
        initial state using the same convention as the QFT game module.
        """
        state = NumpySimulator.validate_state(
            initial_state,
            n_qubits,
        )

        steps = []
        measured = False

        for operation in operations:
            if operation == "measure":
                if measured:
                    raise ValueError("Measurement can only occur once.")

                measured = True
                continue

            if measured:
                raise ValueError("No operations are allowed after measurement.")

            if operation == "qft_layer":
                state = NumpySimulator.qft_layer(state, n_qubits)

            elif operation == "swap":
                state = NumpySimulator.qft_swaps(state, n_qubits)

            else:
                raise ValueError(f"Unknown QFT operation: {operation}")

            steps.append({
                "op": operation,
                "probabilities": NumpySimulator.probabilities(state),
            })

        return {
            "steps": steps,
            "final_probabilities": NumpySimulator.probabilities(state),
            "state": state,
        }
