
from __future__ import annotations

from typing import Any

from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator

from app.engine.noise import resolve_noise, build_noise_model


class QiskitSimulator:
    """
    Shared Qiskit simulation engine for Quantum Playground.

    Responsibilities:
    - Build circuits using GameModule implementations.
    - Apply operations in the user's requested order.
    - Calculate ideal probabilities after each operation.
    - Run ideal and noisy measurements.
    - Calculate success rates.
    - Return frontend-compatible circuit information.
    """

    def __init__(self, shots: int = 1024):
        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        self.shots = shots

    # ---------------------------------------------------------
    # HELPERS
    # ---------------------------------------------------------

    @staticmethod
    def _value(value: Any) -> Any:
        """Convert Enum values to their underlying strings."""
        return getattr(value, "value", value)

    @staticmethod
    def _get_measurement_qubits(
        game: Any,
        n: int,
        hidden: Any,
        circuit: QuantumCircuit,
    ) -> list[int]:
        """
        Get the qubits that represent the answer.

        Games can specify measurement_qubits in meta().
        By default, measure the first n qubits.

        This allows BV to exclude its helper ancilla.
        """

        metadata = game.meta(n, hidden)

        qubits = metadata.get(
            "measurement_qubits",
            list(range(n)),
        )

        if not qubits:
            raise ValueError("At least one measurement qubit is required.")

        if len(set(qubits)) != len(qubits):
            raise ValueError("Measurement qubits cannot contain duplicates.")

        for qubit in qubits:
            if not isinstance(qubit, int):
                raise TypeError("Measurement qubit indices must be integers.")

            if qubit < 0 or qubit >= circuit.num_qubits:
                raise ValueError(
                    f"Invalid measurement qubit index: {qubit}"
                )

        return qubits

    # ---------------------------------------------------------
    # CIRCUIT BUILDING
    # ---------------------------------------------------------

    def build_circuit(
        self,
        game: Any,
        n: int,
        hidden: Any,
        operations: list[str],
    ) -> tuple[QuantumCircuit, list[tuple[str, QuantumCircuit]]]:
        """
        Build the complete circuit and save a snapshot after
        each user-applied operation.

        Measurement is handled separately.
        """

        circuit = game.prepare(n, hidden)

        if not isinstance(circuit, QuantumCircuit):
            raise TypeError("prepare() must return a QuantumCircuit.")

        step_circuits = []
        measurement_requested = False

        for operation in operations:

            if operation == "measure":
                measurement_requested = True
                continue

            if measurement_requested:
                raise ValueError(
                    "No operations are allowed after measurement."
                )

            fragment = game.apply(operation, n, hidden)

            if not isinstance(fragment, QuantumCircuit):
                raise TypeError(
                    "apply() must return a QuantumCircuit."
                )

            if fragment.num_qubits != circuit.num_qubits:
                raise ValueError(
                    "Operation fragment has an incompatible number "
                    "of qubits."
                )

            if fragment.num_clbits > 0:
                raise ValueError(
                    "Operation fragments must not contain classical bits."
                )

            circuit.compose(fragment, inplace=True)

            step_circuits.append(
                (operation, circuit.copy())
            )

        return circuit, step_circuits

    # ---------------------------------------------------------
    # IDEAL PROBABILITIES
    # ---------------------------------------------------------

    @staticmethod
    def calculate_probabilities(
        circuit: QuantumCircuit,
    ) -> list[float]:
        """
        Calculate ideal computational-basis probabilities.

        The returned list follows Qiskit's statevector index order.
        """

        if circuit.num_clbits > 0:
            raise ValueError(
                "Probability calculation requires a circuit "
                "without classical bits."
            )

        state = Statevector.from_instruction(circuit)

        return [
            float(probability)
            for probability in state.probabilities()
        ]

    # ---------------------------------------------------------
    # STEP-BY-STEP PROBABILITIES
    # ---------------------------------------------------------

    def calculate_steps(
        self,
        step_circuits: list[tuple[str, QuantumCircuit]],
    ) -> list[dict[str, Any]]:
        """
        Return ideal probabilities after every user operation.
        """

        results = []

        for operation, circuit in step_circuits:
            results.append({
                "op": operation,
                "probabilities": self.calculate_probabilities(circuit),
            })

        return results

    # ---------------------------------------------------------
    # MEASUREMENT
    # ---------------------------------------------------------

    def measure(
        self,
        circuit: QuantumCircuit,
        measurement_qubits: list[int],
        shots: int,
        seed: int | None = None,
        noise_model: Any = None,
    ) -> dict[str, Any]:
        """
        Measure only the requested qubits.

        Classical bit ordering is arranged so the returned
        bitstring follows measurement_qubits order.
        """

        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        if circuit.num_clbits > 0:
            raise ValueError(
                "Pass a circuit without classical bits."
            )

        if not measurement_qubits:
            raise ValueError("No measurement qubits specified.")

        measured_circuit = QuantumCircuit(
            circuit.num_qubits,
            len(measurement_qubits),
        )

        measured_circuit.compose(circuit, inplace=True)

        # Map the first requested qubit to the leftmost
        # bit in the returned bitstring.
        for index, qubit in enumerate(measurement_qubits):
            classical_bit = len(measurement_qubits) - 1 - index

            measured_circuit.measure(
                qubit,
                classical_bit,
            )

        backend = AerSimulator(noise_model=noise_model)

        compiled_circuit = transpile(
            measured_circuit,
            basis_gates=["u", "cx"],
            optimization_level=0,
            seed_transpiler=seed,
        )

        job = backend.run(
            compiled_circuit,
            shots=shots,
            seed_simulator=seed,
        )

        result = job.result()
        raw_counts = result.get_counts()

        counts = {
            key.replace(" ", ""): int(value)
            for key, value in raw_counts.items()
        }

        return {
            "shots": shots,
            "counts": counts,
        }

    # ---------------------------------------------------------
    # SUCCESS RATE
    # ---------------------------------------------------------

    @staticmethod
    def calculate_success_rate(
        game: Any,
        counts: dict[str, int],
        hidden: Any,
        shots: int,
    ) -> float:
        """
        Success rate = correct shots / total shots.
        """

        correct_shots = sum(
            count
            for bitstring, count in counts.items()
            if game.is_correct(bitstring, hidden)
        )

        return correct_shots / shots

    # ---------------------------------------------------------
    # CIRCUIT DIAGRAM
    # ---------------------------------------------------------

    @staticmethod
    def build_diagram(
        circuit: QuantumCircuit,
        operations: list[str],
    ) -> dict[str, Any]:
        """
        Build a basic logical circuit diagram for the frontend.

        This represents logical operations, not the decomposed
        physical Qiskit gates.
        """

        qubit_labels = [
            f"q{i}" for i in range(circuit.num_qubits)
        ]

        columns = []

        for index, operation in enumerate(operations):

            if operation == "measure":
                kind = "measurement"
                label = "Measurement"

            elif operation == "oracle":
                kind = "oracle"
                label = "Oracle"

            elif operation == "diffuser":
                kind = "diffuser"
                label = "Diffuser"

            elif operation == "swap":
                kind = "swap"
                label = "Swap"

            elif operation == "qft_layer":
                kind = "qft_layer"
                label = "QFT Layer"

            else:
                kind = "gate"
                label = operation.replace("_", " ").title()

            columns.append({
                "index": index,
                "label": label,
                "gates": [{
                    "id": f"gate-{index}",
                    "label": label,
                    "kind": kind,
                    "qubits": list(range(circuit.num_qubits)),
                    "controls": [],
                }],
            })

        return {
            "qubit_labels": qubit_labels,
            "columns": columns,
            "active_column": None,
        }

    # ---------------------------------------------------------
    # CIRCUIT INFORMATION
    # ---------------------------------------------------------

    def circuit_info(
        self,
        circuit: QuantumCircuit,
        operations: list[str],
    ) -> dict[str, Any]:
        return {
            "depth": circuit.depth(),
            "gate_counts": dict(circuit.count_ops()),
            "num_qubits": circuit.num_qubits,
            "diagram": self.build_diagram(
                circuit,
                operations,
            ),
        }

    # ---------------------------------------------------------
    # NOISE CONFIGURATION
    # ---------------------------------------------------------

    def configure_noise(
        self,
        noise_settings: Any,
    ) -> tuple[Any, dict[str, Any]]:
        """
        Convert NoiseSettings into the configuration expected
        by noise.py.

        Returns:
            Aer NoiseModel or None
            NoiseInfo-compatible dictionary
        """

        profile = self._value(
            getattr(noise_settings, "profile", "ideal")
        )

        channels = getattr(
            noise_settings,
            "channels",
            [],
        )

        channel_data = [
            {
                "type": self._value(channel.type),
                "level": self._value(channel.level),
            }
            for channel in channels
        ]

        config = resolve_noise(
            profile=profile,
            channels=channel_data,
        )

        noise_model = build_noise_model(
            config["channels"]
        )

        parameters = {
            channel["type"]: channel["rates"]
            for channel in config["channels"]
        }

        noise_info = {
            "profile": profile,
            "channels": [
                {
                    "type": channel["type"],
                    "level": channel["level"],
                }
                for channel in config["channels"]
            ],
            "parameters": parameters,
        }

        return noise_model, noise_info

    # ---------------------------------------------------------
    # COMPLETE EXECUTION
    # ---------------------------------------------------------

    def execute(
        self,
        game: Any,
        n: int,
        hidden: Any,
        operations: list[str],
        shots: int | None = None,
        noise_settings: Any = None,
        seed: int | None = None,
    ) -> dict[str, Any]:
        """
        Execute a complete game simulation.

        Runs ideal and noisy measurement simulations,
        calculates success rates, and returns the shared
        RunResponse-compatible structure.
        """

        shots = shots if shots is not None else self.shots

        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        # Build circuit and step snapshots.
        circuit, step_circuits = self.build_circuit(
            game=game,
            n=n,
            hidden=hidden,
            operations=operations,
        )

        # Get the answer qubits.
        measurement_qubits = self._get_measurement_qubits(
            game,
            n,
            hidden,
            circuit,
        )

        # Calculate ideal probabilities.
        steps = self.calculate_steps(step_circuits)

        ideal_probabilities = self.calculate_probabilities(
            circuit
        )

        # Configure noise.
        if noise_settings is None:
            noise_settings = {"profile": "ideal", "channels": []}

        noise_model, noise_info = self.configure_noise(
            noise_settings
        )

        # Run ideal measurement.
        ideal_measurement = self.measure(
            circuit=circuit,
            measurement_qubits=measurement_qubits,
            shots=shots,
            seed=seed,
        )

        ideal_counts = ideal_measurement["counts"]

        ideal_success_rate = self.calculate_success_rate(
            game=game,
            counts=ideal_counts,
            hidden=hidden,
            shots=shots,
        )

        # Run noisy measurement only when noise is configured.
        noisy_result = None
        noisy_success_rate = None

        if noise_model is not None:
            noisy_measurement = self.measure(
                circuit=circuit,
                measurement_qubits=measurement_qubits,
                shots=shots,
                seed=seed,
                noise_model=noise_model,
            )

            noisy_counts = noisy_measurement["counts"]

            noisy_result = {
                "counts": noisy_counts,
            }

            noisy_success_rate = self.calculate_success_rate(
                game=game,
                counts=noisy_counts,
                hidden=hidden,
                shots=shots,
            )

        # Most frequently measured ideal answer.
        answer = max(
            ideal_counts,
            key=ideal_counts.get,
        )

        # Game-specific educational metadata.
        metadata = game.meta(n, hidden)

        if not isinstance(metadata, dict):
            raise TypeError("meta() must return a dictionary.")

        # Remove internal measurement configuration from
        # the educational metadata.
        public_metadata = {
            key: value
            for key, value in metadata.items()
            if key != "measurement_qubits"
        }

        return {
            "steps": steps,
            "final": {
                "ideal": {
                    "probabilities": ideal_probabilities,
                    "counts": ideal_counts,
                },
                "noisy": noisy_result,
            },
            "success_rate": {
                "ideal": ideal_success_rate,
                "noisy": noisy_success_rate,
            },
            "answer": answer,
            "noise": noise_info,
            "circuit": self.circuit_info(
                circuit,
                operations,
            ),
            "meta": public_metadata,
        }
