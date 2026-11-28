
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from qiskit import QuantumCircuit

from app.engine.games.base import GameModule
from app.engine.games.example import ExampleGame
from app.engine.qiskit_sim import QiskitSimulator


def test_example_game():
    print("\n=== Testing P-2: Game Module ===")

    game = ExampleGame()

    assert isinstance(game, GameModule)

    circuit = game.prepare(3, "101")
    assert isinstance(circuit, QuantumCircuit)
    assert circuit.num_qubits == 3

    fragment = game.apply("hadamard", 3, "101")
    assert isinstance(fragment, QuantumCircuit)

    assert game.is_correct("101", "101") is True
    assert game.is_correct("000", "101") is False

    metadata = game.meta(3, "101")
    assert isinstance(metadata, dict)

    print("P-2 GameModule tests passed!")


def test_qiskit_simulator():
    print("\n=== Testing P-3: Qiskit Simulator ===")

    game = ExampleGame()
    simulator = QiskitSimulator(shots=1024)

    # Test circuit building
    circuit, step_circuits = simulator.build_circuit(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard"],
    )

    assert circuit.num_qubits == 3
    assert len(step_circuits) == 2

    print("Circuit building passed!")

    # Test probability calculation
    probabilities = simulator.calculate_probabilities(circuit)

    assert len(probabilities) == 8
    assert abs(sum(probabilities.values()) - 1.0) < 1e-9

    print("Probability calculation passed!")

    # Test step-by-step probabilities
    steps = simulator.calculate_steps(step_circuits)

    assert len(steps) == 2
    assert "probabilities" in steps[0]

    print("Step simulation passed!")

    # Test measurement
    measurement = simulator.measure(circuit)

    assert measurement["shots"] == 1024
    assert sum(measurement["counts"].values()) == 1024

    print("Measurement passed!")

    # Test circuit information
    info = simulator.circuit_info(circuit)

    assert info["num_qubits"] == 3
    assert "depth" in info
    assert "gate_counts" in info

    print("Circuit information passed!")

    # Test complete execution
    result = simulator.execute(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard"],
    )

    assert "steps" in result
    assert "final" in result
    assert "circuit" in result
    assert "meta" in result

    print("Complete execution passed!")

    print("\nAll P-3 Qiskit Simulator tests passed!")


if __name__ == "__main__":
    test_example_game()
    test_qiskit_simulator()
