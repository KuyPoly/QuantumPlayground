"""Tests for engine/grover.py"""

import sys
from math import asin, sin, sqrt
from pathlib import Path

import numpy as np
import pytest
from qiskit.quantum_info import Statevector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.engine.games import grover

N_QUBITS = 7


def state_after(ops: list[str], target: int, n: int = N_QUBITS) -> np.ndarray:
    qc = grover.prepare(n, target)
    for op in ops:
        qc.compose(grover.apply(op, n, target), inplace=True)
    return Statevector(qc).data


def target_probabilities(n: int, target: int, rounds: int) -> list[np.ndarray]:
    """Probabilities of every chest after k = 0 … rounds rounds (one round = oracle + diffuser)."""
    one_round = grover.apply("oracle", n, target).compose(grover.apply("diffuser", n, target))
    state = Statevector(grover.prepare(n, target))
    out = [state.probabilities()]
    for _ in range(rounds):
        state = state.evolve(one_round)
        out.append(state.probabilities())
    return out


def test_oracle_flips_only_the_target():
    target = 37
    before = state_after([], target)
    after = state_after(["oracle"], target)
    expected = before.copy()
    expected[target] *= -1
    assert np.allclose(after, expected)


def test_diffuser_is_inversion_about_the_mean():
    # Any state, not just Grover's: each amplitude a becomes 2·mean − a.
    rng = np.random.default_rng(7)
    amps = rng.normal(size=2**N_QUBITS) + 1j * rng.normal(size=2**N_QUBITS)
    amps /= np.linalg.norm(amps)

    out = Statevector(amps).evolve(grover.apply("diffuser", N_QUBITS, 0))
    expected = Statevector(2 * amps.mean() - amps)
    assert out.equiv(expected)  # equal up to the diffuser's global phase of −1


@pytest.mark.parametrize("n", [7, 10])
@pytest.mark.parametrize("target_pick", ["zero", "middle", "last"])
def test_probability_follows_sin_squared(n, target_pick):
    size = 2**n
    target = {"zero": 0, "middle": size // 3, "last": size - 1}[target_pick]
    theta = asin(1 / sqrt(size))
    optimal = grover.meta(n, target)["optimal_rounds"]

    for k, probs in enumerate(target_probabilities(n, target, 2 * optimal)):
        p = sin((2 * k + 1) * theta) ** 2
        assert probs[target] == pytest.approx(p, abs=1e-9), f"k = {k}"
        others = np.delete(probs, target)
        assert np.allclose(others, (1 - p) / (size - 1), atol=1e-9)  # the rest stay equal


@pytest.mark.parametrize("n", [7, 8, 9, 10])
def test_overshooting_after_the_optimal_round(n):
    target = 5
    optimal = grover.meta(n, target)["optimal_rounds"]
    p = [probs[target] for probs in target_probabilities(n, target, 2 * optimal)]

    assert int(np.argmax(p)) == optimal  # best at the optimal round …
    assert p[optimal] > 0.99
    assert p[optimal + 1] < p[optimal]  # … then it falls
    assert p[2 * optimal] < 0.1  # twice the rounds is nearly back to nothing


def test_measure_adds_no_gates():
    assert grover.apply("measure", N_QUBITS, 100).size() == 0
    assert np.allclose(state_after(["oracle", "diffuser", "measure"], 100), state_after(["oracle", "diffuser"], 100))


def test_meta_and_is_correct():
    m = grover.meta(N_QUBITS, 5)
    assert m["N"] == 128 and m["optimal_rounds"] == 8 and m["max_ops"] == 48
    assert grover.meta(10, 5)["optimal_rounds"] == 25
    assert grover.is_correct("0000101", 5)
    assert not grover.is_correct("0000100", 5)


def test_rejects_bad_input():
    with pytest.raises(ValueError):
        grover.apply("hadamard", N_QUBITS, 0)
    with pytest.raises(ValueError):
        grover.prepare(N_QUBITS, 128)
    with pytest.raises(ValueError):
        grover.apply("oracle", N_QUBITS, -1)


if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__]))
