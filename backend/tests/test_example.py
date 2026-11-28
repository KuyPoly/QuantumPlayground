
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.engine.games.base import GameModule
from app.engine.games.example import ExampleGame
from app.engine.qiskit_sim import QiskitSimulator
from app.schemas import RunResponse, NoiseSettings


def test_qiskit_simulator():
    game = ExampleGame()
    simulator = QiskitSimulator(shots=1024)

    assert isinstance(game, GameModule)

    # Test ideal simulation
    result = simulator.execute(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard"],
        shots=1024,
        noise_settings=NoiseSettings(profile="ideal"),
        seed=42,
    )

    # Validate response against Pydantic schema
    response = RunResponse(**result)

    assert len(response.steps) == 1
    assert response.steps[0].op == "hadamard"

    assert len(response.final.ideal.probabilities) == 8
    assert sum(response.final.ideal.counts.values()) == 1024

    assert response.success_rate.ideal >= 0
    assert response.answer is not None

    assert response.final.noisy is None

    print("Ideal simulation passed!")

    # Test noisy simulation
    noisy_result = simulator.execute(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard"],
        shots=1024,
        noise_settings=NoiseSettings(profile="low-noise"),
        seed=42,
    )

    noisy_response = RunResponse(**noisy_result)

    assert noisy_response.final.noisy is not None
    assert sum(
        noisy_response.final.noisy.counts.values()
    ) == 1024

    assert noisy_response.success_rate.noisy is not None

    print("Noisy simulation passed!")

    print("\nAll Qiskit simulator tests passed!")


if __name__ == "__main__":
    test_qiskit_simulator()
