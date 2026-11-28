
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator

from app.engine.noise import resolve_noise, build_noise_model

HistoryOperation = Callable[[str, int, Any, list[str]], QuantumCircuit]


class QiskitSimulator:
    """Shared Qiskit simulation engine for Quantum Playground."""

    def __init__(self, shots: int = 1024):
        if shots < 1:
            raise ValueError("Shots must be at least 1.")
        self.shots = shots

    # ---------------------------------------------------------
    # HELPERS
    # ---------------------------------------------------------

    @staticmethod
    def _value(value: Any) -> Any:
        """Convert Enum values to their underlying values."""
        return getattr(value, "value", value)

    @staticmethod
    def _get_field(obj: Any, field: str, default: Any = None) -> Any:
        """Read a field from either a Pydantic model or a dictionary."""
        if isinstance(obj, dict):
            return obj.get(field, default)
        return getattr(obj, field, default)

    @staticmethod
    def _get_measurement_qubits(
        game: Any,
        n: int,
        hidden: Any,
        circuit: QuantumCircuit,
    ) -> list[int]:
        """Get answer qubits, excluding helper ancillas when necessary."""

        metadata = game.meta(n, hidden)
        qubits = metadata.get("measurement_qubits", list(range(n)))

        if not qubits:
            raise ValueError("At least one measurement qubit is required.")

        if len(set(qubits)) != len(qubits):
            raise ValueError("Measurement qubits cannot contain duplicates.")

        for qubit in qubits:
            if not isinstance(qubit, int) or isinstance(qubit, bool):
                raise TypeError("Measurement qubit indices must be integers.")

            if qubit < 0 or qubit >= circuit.num_qubits:
                raise ValueError(f"Invalid measurement qubit index: {qubit}")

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
        *,
        apply_with_history: HistoryOperation | None = None,
    ) -> tuple[QuantumCircuit, list[tuple[str, QuantumCircuit]]]:
        """Build the circuit and save a snapshot after each operation."""

        preparation, circuit, steps = self._build_circuits(game, n, hidden, operations, apply_with_history)
        return preparation.compose(circuit), [(op, preparation.compose(step)) for op, step in steps]

    def _build_circuits(
        self,
        game: Any,
        n: int,
        hidden: Any,
        operations: list[str],
        apply_with_history: HistoryOperation | None = None,
    ) -> tuple[QuantumCircuit, QuantumCircuit, list[tuple[str, QuantumCircuit]]]:
        """Keep tune and register preparation separate from the player's gates."""
        preparation = game.prepare(n, hidden)

        if not isinstance(preparation, QuantumCircuit):
            raise TypeError("prepare() must return a QuantumCircuit.")

        circuit = QuantumCircuit(preparation.num_qubits)
        step_circuits: list[tuple[str, QuantumCircuit]] = []
        measurement_requested = False

        for index, operation in enumerate(operations):
            if operation == "measure":
                if measurement_requested:
                    raise ValueError("Measurement can only be requested once.")
                measurement_requested = True
                continue

            if measurement_requested:
                raise ValueError("No operations are allowed after measurement.")

            if apply_with_history is None:
                fragment = game.apply(operation, n, hidden)
            else:
                fragment = apply_with_history(operation, n, hidden, operations[:index])

            if not isinstance(fragment, QuantumCircuit):
                raise TypeError("apply() must return a QuantumCircuit.")

            if fragment.num_qubits != circuit.num_qubits:
                raise ValueError(
                    "Operation fragment has an incompatible number of qubits."
                )

            if fragment.num_clbits > 0:
                raise ValueError(
                    "Operation fragments must not contain classical bits."
                )

            circuit.compose(fragment, inplace=True)
            step_circuits.append((operation, circuit.copy()))

        return preparation, circuit, step_circuits

    # ---------------------------------------------------------
    # IDEAL PROBABILITIES
    # ---------------------------------------------------------

    @staticmethod
    def calculate_probabilities(
        circuit: QuantumCircuit,
        measurement_qubits: list[int] | None = None,
        initial_state: Statevector | None = None,
    ) -> list[float]:
        """
        Calculate ideal probabilities.

        When measurement_qubits is provided, probabilities are
        projected onto those qubits. This excludes helper ancillas,
        such as the BV ancilla.

        Qiskit's normal bit ordering is preserved:
        qubit 0 is the rightmost bit.
        """

        if circuit.num_clbits > 0:
            raise ValueError(
                "Probability calculation requires a circuit without classical bits."
            )

        state = Statevector.from_instruction(circuit) if initial_state is None else initial_state.evolve(circuit)

        probabilities = state.probabilities(
            qargs=measurement_qubits
        )

        return [float(probability) for probability in probabilities]

    # ---------------------------------------------------------
    # STEP-BY-STEP PROBABILITIES
    # ---------------------------------------------------------

    def calculate_steps(
        self,
        step_circuits: list[tuple[str, QuantumCircuit]],
        measurement_qubits: list[int],
        initial_state: Statevector | None = None,
    ) -> list[dict[str, Any]]:
        """Return answer-register probabilities after each operation."""

        results = []

        for operation, circuit in step_circuits:
            results.append({
                "op": operation,
                "probabilities": self.calculate_probabilities(
                    circuit,
                    measurement_qubits,
                    initial_state,
                ),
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
        initial_state: Statevector | None = None,
    ) -> dict[str, Any]:
        """
        Measure only the requested answer qubits.

        Qubit i is mapped to classical bit i. Therefore, Qiskit's
        displayed bitstring has qubit 0 on the right.
        """

        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        if circuit.num_clbits > 0:
            raise ValueError("Pass a circuit without classical bits.")

        if not measurement_qubits:
            raise ValueError("No measurement qubits specified.")

        measured_circuit = QuantumCircuit(
            circuit.num_qubits,
            len(measurement_qubits),
        )
        basis_gates = ["u", "cx"]
        backend = AerSimulator(noise_model=noise_model)
        if initial_state is not None:
            measured_circuit.set_statevector(initial_state)
            basis_gates.append("set_statevector")
            backend.set_options(method="statevector")
        measured_circuit.compose(circuit, inplace=True)

        for index, qubit in enumerate(measurement_qubits):
            # q0 -> c0, q1 -> c1, etc.
            # Qiskit displays c[n-1] ... c[1] c[0],
            # so qubit 0 appears on the right.
            measured_circuit.measure(qubit, index)

        compiled_circuit = transpile(
            measured_circuit,
            backend,
            basis_gates=basis_gates,
            optimization_level=0,
            seed_transpiler=seed,
        )

        job = backend.run(
            compiled_circuit,
            shots=shots,
            seed_simulator=seed,
        )

        raw_counts = job.result().get_counts()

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
        """Calculate correct shots divided by total shots."""

        if shots < 1:
            raise ValueError("Shots must be at least 1.")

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
        """Build a basic logical circuit diagram for the frontend."""

        qubit_labels = [f"q{i}" for i in range(circuit.num_qubits)]
        columns = []

        for index, operation in enumerate(operations):
            if operation == "measure":
                kind, label = "measurement", "Measurement"
            elif operation == "oracle":
                kind, label = "oracle", "Oracle"
            elif operation == "diffuser":
                kind, label = "diffuser", "Diffuser"
            elif operation == "swap":
                kind, label = "swap", "Swap"
            elif operation == "qft_layer":
                kind, label = "qft_layer", "QFT Layer"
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
            "gate_counts": {
                name: int(count)
                for name, count in circuit.count_ops().items()
            },
            "num_qubits": circuit.num_qubits,
            "diagram": self.build_diagram(circuit, operations),
        }

    # ---------------------------------------------------------
    # NOISE CONFIGURATION
    # ---------------------------------------------------------

    def configure_noise(
        self,
        noise_settings: Any,
    ) -> tuple[Any, dict[str, Any]]:
        """Build the Aer noise model and its response information."""

        profile = self._value(
            self._get_field(noise_settings, "profile", "ideal")
        )

        channels = self._get_field(noise_settings, "channels", []) or []

        channel_data = []
        for channel in channels:
            channel_data.append({
                "type": self._value(
                    self._get_field(channel, "type")
                ),
                "level": self._value(
                    self._get_field(channel, "level")
                ),
            })

        config = resolve_noise(
            profile=profile,
            channels=channel_data,
        )

        noise_model = build_noise_model(config["channels"])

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
        *,
        apply_with_history: HistoryOperation | None = None,
    ) -> dict[str, Any]:
        """
        Execute a game simulation.

        Statevector probabilities are calculated after each operation.
        Shot-based ideal and noisy measurements only run when the
        operations contain "measure".
        """

        shots = shots if shots is not None else self.shots

        if shots < 1:
            raise ValueError("Shots must be at least 1.")

        preparation, user_circuit, step_circuits = self._build_circuits(
            game=game,
            n=n,
            hidden=hidden,
            operations=operations,
            apply_with_history=apply_with_history,
        )

        measurement_qubits = self._get_measurement_qubits(
            game,
            n,
            hidden,
            user_circuit,
        )

        initial_state = Statevector.from_instruction(preparation)
        steps = self.calculate_steps(
            step_circuits,
            measurement_qubits,
            initial_state,
        )

        # Final probabilities are also limited to the answer register.
        ideal_probabilities = (
            steps[-1]["probabilities"]
            if steps
            else initial_state.probabilities(qargs=measurement_qubits).tolist()
        )

        if noise_settings is None:
            noise_settings = {"profile": "ideal", "channels": []}

        noise_model, noise_info = self.configure_noise(noise_settings)

        # Defaults for requests that have not measured yet.
        ideal_result = None
        noisy_result = None
        ideal_success_rate = None
        noisy_success_rate = None
        answer = None

        should_measure = "measure" in operations

        if should_measure:
            ideal_measurement = self.measure(
                circuit=user_circuit,
                measurement_qubits=measurement_qubits,
                shots=shots,
                seed=seed,
                initial_state=initial_state,
            )

            ideal_counts = ideal_measurement["counts"]

            ideal_result = {
                "probabilities": ideal_probabilities,
                "counts": ideal_counts,
            }

            ideal_success_rate = self.calculate_success_rate(
                game=game,
                counts=ideal_counts,
                hidden=hidden,
                shots=shots,
            )

            answer = max(ideal_counts, key=ideal_counts.get)

            # Noisy measurement only when a noise model exists.
            if noise_model is not None:
                noisy_measurement = self.measure(
                    circuit=user_circuit,
                    measurement_qubits=measurement_qubits,
                    shots=shots,
                    seed=seed,
                    noise_model=noise_model,
                    initial_state=initial_state,
                )

                noisy_counts = noisy_measurement["counts"]

                noisy_success_rate = self.calculate_success_rate(
                    game=game,
                    counts=noisy_counts,
                    hidden=hidden,
                    shots=shots,
                )
                noisy_result = {
                    "counts": noisy_counts,
                    "success_rate": noisy_success_rate,
                }

        metadata = game.meta(n, hidden)

        if not isinstance(metadata, dict):
            raise TypeError("meta() must return a dictionary.")

        public_metadata = {
            key: value
            for key, value in metadata.items()
            if key != "measurement_qubits"
        }

        return {
            "steps": steps,
            "final": {
                "ideal": ideal_result,
                "noisy": noisy_result,
            },
            "success_rate": {
                "ideal": ideal_success_rate,
                "noisy": noisy_success_rate,
            },
            "answer": answer,
            "noise": noise_info,
            "circuit": self.circuit_info(user_circuit, operations),
            "meta": public_metadata,
        }
