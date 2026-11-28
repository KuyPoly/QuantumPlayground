import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from qiskit import QuantumCircuit
from app.engine.games.base import GameModule
from app.engine.games.example import ExampleGame


def test_example_game():
    game = ExampleGame()

    # Check interface
    assert isinstance(game, GameModule)

    # Test prepare()
    circuit = game.prepare(3, "101")
    assert isinstance(circuit, QuantumCircuit)
    assert circuit.num_qubits == 3

    # Test apply()
    fragment = game.apply("hadamard", 3, "101")
    assert isinstance(fragment, QuantumCircuit)
    assert fragment.num_qubits == 3

    # Test is_correct()
    assert game.is_correct("101", "101") is True
    assert game.is_correct("000", "101") is False

    # Test meta()
    metadata = game.meta(3, "101")
    assert isinstance(metadata, dict)
    assert metadata["num_qubits"] == 3

    print("All ExampleGame tests passed!")


if __name__ == "__main__":
    test_example_game()