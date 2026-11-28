
import numpy as np
import pytest

from app.engine.numpy_sim import NumpySimulator


def test_zero_state():
    state = NumpySimulator.zero_state(2)

    assert np.allclose(state, [1, 0, 0, 0])


def test_hadamard_creates_equal_probabilities():
    state = NumpySimulator.zero_state(1)
    state = NumpySimulator.apply_h(state, 1, 0)

    assert np.allclose(
        NumpySimulator.probabilities(state),
        [0.5, 0.5],
    )


def test_grover_finds_target_after_one_round():
    result = NumpySimulator.simulate_grover(
        n_qubits=2,
        target=3,
        operations=["oracle", "diffuser", "measure"],
    )

    probabilities = result["final_probabilities"]

    assert probabilities[3] == pytest.approx(1.0)
    assert sum(probabilities) == pytest.approx(1.0)


def test_bv_finds_secret():
    result = NumpySimulator.simulate_bv(
        n_qubits=3,
        secret="101",
        operations=["h_all", "oracle", "h_all", "measure"],
    )

    probabilities = result["final_probabilities"]

    # Qiskit-style bit ordering: the rightmost bit is qubit 0.
    expected_index = int("101", 2)

    assert probabilities[expected_index] == pytest.approx(1.0)


def test_qft_of_zero_state_is_uniform():
    initial_state = NumpySimulator.zero_state(3)

    result = NumpySimulator.simulate_qft(
        initial_state=initial_state,
        n_qubits=3,
        operations=["qft_layer", "swap", "measure"],
    )

    assert np.allclose(
        result["final_probabilities"],
        [1 / 8] * 8,
    )


def test_invalid_state_size():
    with pytest.raises(ValueError):
        NumpySimulator.validate_state(
            np.array([1, 0]),
            n_qubits=2,
        )


def test_invalid_grover_target():
    with pytest.raises(ValueError):
        NumpySimulator.simulate_grover(
            n_qubits=2,
            target=4,
            operations=[],
        )
