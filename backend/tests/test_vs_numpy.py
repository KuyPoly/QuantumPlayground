"""Cross-check the ideal Qiskit executor against the NumPy reference."""

import numpy as np
import pytest

from app.engine.games import bv, grover, qft
from app.engine.numpy_sim import NumpySimulator
from app.engine.qiskit_sim import QiskitSimulator

SHOTS = 4096
SEED = 21
PROBABILITY_TOLERANCE = 1e-9


def assert_matches_reference(actual, reference, n):
    actual_steps = actual["steps"]
    reference_steps = reference["steps"]
    assert [step["op"] for step in actual_steps] == [step["op"] for step in reference_steps]

    ideal = actual["final"]["ideal"]
    expected_probabilities = reference["final_probabilities"]
    actual_vectors = np.array([
        *(step["probabilities"] for step in actual_steps), ideal["probabilities"],
    ])
    expected_vectors = np.array([
        *(step["probabilities"] for step in reference_steps), expected_probabilities,
    ])
    assert actual_vectors.shape == expected_vectors.shape == (len(reference_steps) + 1, 2**n)
    max_probability_error = np.max(np.abs(actual_vectors - expected_vectors))
    assert max_probability_error < PROBABILITY_TOLERANCE

    counts = ideal["counts"]
    assert sum(counts.values()) == SHOTS
    assert all(
        len(bits) == n and set(bits) <= {"0", "1"} and count > 0
        for bits, count in counts.items()
    )
    observed = np.array([counts.get(format(index, f"0{n}b"), 0) for index in range(2**n)]) / SHOTS
    sampling_error = np.abs(observed - expected_probabilities)

    # Each outcome has binomial variance. The one-shot allowance accounts for discrete counts.
    probabilities = np.clip(expected_probabilities, 0, 1)
    tolerance = 6 * np.sqrt(probabilities * (1 - probabilities) / SHOTS) + 1 / SHOTS
    np.testing.assert_array_less(sampling_error, tolerance)

    print(f"max ideal error {max_probability_error:.3e}, max sampling error {np.max(sampling_error):.6f}")


@pytest.mark.parametrize("n", [7, 10])
def test_grover_matches_numpy(n):
    target = 2 ** (n - 1) + 13
    operations = ["oracle", "diffuser"] * 2 + ["measure"]
    actual = QiskitSimulator().execute(grover, n, target, operations, shots=SHOTS, seed=SEED)
    reference = NumpySimulator.simulate_grover(n, target, operations)
    assert_matches_reference(actual, reference, n)


@pytest.mark.parametrize("secret", ["1010010", "1101000010"])
def test_bv_matches_numpy(secret):
    n = len(secret)
    operations = ["h_all", "oracle", "h_all", "measure"]
    actual = QiskitSimulator().execute(bv, n, secret, operations, shots=SHOTS, seed=SEED)
    reference = NumpySimulator.simulate_bv(n, secret, operations)
    assert_matches_reference(actual, reference, n)


@pytest.mark.parametrize("n", [7, 10])
def test_qft_matches_numpy(n):
    notes = [5, 20]
    operations = ["qft_layer"] * n + ["swap"]
    actual = QiskitSimulator().execute(
        qft, n, {"notes": notes}, operations + ["measure"],
        shots=SHOTS, seed=SEED, apply_with_history=qft.apply,
    )
    positions = 2 * np.pi * np.arange(2**n) / 2**n
    samples = np.cos(notes[0] * positions) + np.cos(notes[1] * positions)
    reference = NumpySimulator.simulate_qft(samples / np.linalg.norm(samples), n, operations)
    assert_matches_reference(actual, reference, n)
