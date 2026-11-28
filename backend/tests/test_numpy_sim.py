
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
        operations=["qft_layer"] * 3 + ["swap", "measure"],
    )

    assert np.allclose(
        result["final_probabilities"],
        [1 / 8] * 8,
    )


@pytest.mark.parametrize("n", [7, 8])
def test_qft_complex_state_matches_fourier_transform(n):
    rng = np.random.default_rng(n)
    size = 2**n
    state = NumpySimulator.amplitude_state(
        rng.normal(size=size) + 1j * rng.normal(size=size), n
    )
    result = NumpySimulator.simulate_qft(state, n, ["qft_layer"] * n + ["swap", "measure"])
    expected = np.fft.ifft(state, norm="ortho")
    np.testing.assert_allclose(result["state"], expected, atol=1e-12, rtol=0)
    assert len(result["steps"]) == n + 2


@pytest.mark.parametrize("operations", [["qft_layer"] * 8, ["measure", "swap"], ["swap"] * 10])
def test_qft_rejects_invalid_operation_history(operations):
    with pytest.raises(ValueError):
        NumpySimulator.simulate_qft(NumpySimulator.zero_state(7), 7, operations)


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
