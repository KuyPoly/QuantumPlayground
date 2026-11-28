from __future__ import annotations

from typing import Any

import numpy as np

from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator


class QiskitSimulator:
    """
    Shared Qiskit simulation engine for Quantum Playground.

    Responsibilities:
    - Build circuits from game modules.
    - Apply user operations in order.
    - Calculate probability distributions after each operation.
    - Run final measurements.
    - Return measurement counts and circuit statistics.

    Game-specific algorithm logic belongs in the game modules.
    """

    def __init__(self, shots: int = 1024):
        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        self.shots = shots
        self.backend = AerSimulator()

    # ---------------------------------------------------------
    # CIRCUIT BUILDING
    # ---------------------------------------------------------

    def build_circuit(
        self,
        game: Any,
        n: int,
        hidden: Any,
        operations: list[Any],
    ) -> tuple[QuantumCircuit, list[QuantumCircuit]]:
        """
        Build a circuit using the selected game module.

        Returns:
            circuit: Complete circuit without measurement.
            step_circuits: Circuit snapshot after every operation.
        """

        circuit = game.prepare(n, hidden)

        if not isinstance(circuit, QuantumCircuit):
            raise TypeError("prepare() must return a QuantumCircuit.")

        step_circuits = [circuit.copy()]

        for operation in operations:

            # Measurement is handled separately at the end.
            if operation == "measure":
                continue

            fragment = game.apply(operation, n, hidden)

            if not isinstance(fragment, QuantumCircuit):
                raise TypeError("apply() must return a QuantumCircuit.")

            if fragment.num_qubits != circuit.num_qubits:
                raise ValueError(
                    "Operation fragment has an incompatible number of qubits."
                )

            if fragment.num_clbits > 0:
                raise ValueError(
                    "Game operation fragments must not contain classical bits."
                )

            circuit.compose(fragment, inplace=True)

            step_circuits.append(circuit.copy())

        return circuit, step_circuits

    # ---------------------------------------------------------
    # PROBABILITY CALCULATION
    # ---------------------------------------------------------

    @staticmethod
    def calculate_probabilities(
        circuit: QuantumCircuit,
    ) -> dict[str, float]:
        """
        Calculate ideal probabilities using Statevector.

        Returns:
            Dictionary mapping bitstrings to probabilities.
        """

        if circuit.num_clbits > 0:
            raise ValueError(
                "Probability calculation requires a circuit without measurement."
            )

        state = Statevector.from_instruction(circuit)
        raw_probabilities = state.probabilities()

        n = circuit.num_qubits

        return {
            format(index, f"0{n}b"): float(probability)
            for index, probability in enumerate(raw_probabilities)
        }

    # ---------------------------------------------------------
    # STEP-BY-STEP PROBABILITIES
    # ---------------------------------------------------------

    def calculate_steps(
        self,
        step_circuits: list[QuantumCircuit],
    ) -> list[dict[str, Any]]:
        """
        Calculate probability distributions after every operation.
        """

        results = []

        for index, circuit in enumerate(step_circuits):

            probabilities = self.calculate_probabilities(circuit)

            results.append({
                "step": index,
                "probabilities": probabilities,
            })

        return results

    # ---------------------------------------------------------
    # FINAL MEASUREMENT
    # ---------------------------------------------------------

    def measure(
        self,
        circuit: QuantumCircuit,
        shots: int | None = None,
    ) -> dict[str, Any]:
        """
        Execute a final measurement using Qiskit Aer.

        Returns:
            shots
            counts
            probabilities
        """

        shots = shots if shots is not None else self.shots

        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        if circuit.num_clbits > 0:
            raise ValueError(
                "Pass a circuit without classical bits. "
                "The simulator adds measurement automatically."
            )

        measured_circuit = circuit.copy()

        measured_circuit.measure_all()

        compiled_circuit = transpile(
            measured_circuit,
            self.backend,
        )

        job = self.backend.run(
            compiled_circuit,
            shots=shots,
        )

        result = job.result()
        counts = result.get_counts()

        # Normalize bitstring keys and counts.
        normalized_counts = {
            key.replace(" ", ""): int(value)
            for key, value in counts.items()
        }

        probabilities = {
            bitstring: count / shots
            for bitstring, count in normalized_counts.items()
        }

        return {
            "shots": shots,
            "counts": normalized_counts,
            "probabilities": probabilities,
        }

    # ---------------------------------------------------------
    # CIRCUIT INFORMATION
    # ---------------------------------------------------------

    @staticmethod
    def circuit_info(circuit: QuantumCircuit) -> dict[str, Any]:
        """
        Return basic circuit statistics.
        """

        return {
            "num_qubits": circuit.num_qubits,
            "depth": circuit.depth(),
            "gate_counts": dict(circuit.count_ops()),
            "size": circuit.size(),
        }

    # ---------------------------------------------------------
    # COMPLETE EXECUTION
    # ---------------------------------------------------------

    def execute(
        self,
        game: Any,
        n: int,
        hidden: Any,
        operations: list[Any],
        shots: int | None = None,
    ) -> dict[str, Any]:
        """
        Execute a complete game simulation.

        This method:
        1. Builds the circuit.
        2. Calculates step-by-step probabilities.
        3. Calculates final ideal probabilities.
        4. Runs final measurement.
        5. Returns circuit information and game metadata.
        """

        circuit, step_circuits = self.build_circuit(
            game=game,
            n=n,
            hidden=hidden,
            operations=operations,
        )

        steps = self.calculate_steps(step_circuits)

        ideal_probabilities = self.calculate_probabilities(circuit)

        measurement = self.measure(
            circuit=circuit,
            shots=shots,
        )

        metadata = game.meta(n, hidden)

        # Check whether the metadata can be serialized.
        if not isinstance(metadata, dict):
            raise TypeError("meta() must return a dictionary.")

        return {
            "steps": steps,
            "final": {
                "ideal": {
                    "probabilities": ideal_probabilities,
                },
                "measurement": measurement,
            },
            "circuit": self.circuit_info(circuit),
            "meta": metadata,
        }
