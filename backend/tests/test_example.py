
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

    # ===================================
    # Test 1: Before measurement
    # ===================================
    result = simulator.execute(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard"],
        shots=1024,
        noise_settings=NoiseSettings(profile="ideal"),
        seed=42,
    )

    response = RunResponse(**result)

    assert len(response.steps) == 1
    assert response.steps[0].op == "hadamard"
    assert len(response.steps[0].probabilities) == 8

    # Measurement results should not exist yet
    assert response.final.ideal is None
    assert response.final.noisy is None
    assert response.success_rate.ideal is None
    assert response.success_rate.noisy is None
    assert response.answer is None

    print("Pre-measurement test passed!")

    # ===================================
    # Test 2: Ideal measurement
    # ===================================
    ideal_result = simulator.execute(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard", "measure"],
        shots=1024,
        noise_settings=NoiseSettings(profile="ideal"),
        seed=42,
    )

    ideal_response = RunResponse(**ideal_result)

    # Measurement is handled separately, not counted as a step
    assert len(ideal_response.steps) == 1
    assert ideal_response.steps[0].op == "hadamard"

    assert ideal_response.final.ideal is not None
    assert len(ideal_response.final.ideal.probabilities) == 8
    assert sum(ideal_response.final.ideal.counts.values()) == 1024

    assert ideal_response.success_rate.ideal is not None
    assert ideal_response.answer is not None

    assert ideal_response.final.noisy is None

    print("Ideal measurement test passed!")

    # ===================================
    # Test 3: Noisy measurement
    # ===================================
    noisy_result = simulator.execute(
        game=game,
        n=3,
        hidden="101",
        operations=["hadamard", "measure"],
        shots=1024,
        noise_settings=NoiseSettings(profile="low-noise"),
        seed=42,
    )

    noisy_response = RunResponse(**noisy_result)

    assert len(noisy_response.steps) == 1
    assert noisy_response.steps[0].op == "hadamard"

    assert noisy_response.final.ideal is not None
    assert noisy_response.final.noisy is not None

    assert sum(
        noisy_response.final.ideal.counts.values()
    ) == 1024

    assert sum(
        noisy_response.final.noisy.counts.values()
    ) == 1024

    assert noisy_response.success_rate.ideal is not None
    assert noisy_response.success_rate.noisy is not None

    print("Noisy measurement test passed!")

    print("\nAll Qiskit simulator tests passed!")


if __name__ == "__main__":
    test_qiskit_simulator()
