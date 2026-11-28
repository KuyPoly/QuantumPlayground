"""S-2: the QFT game module equals the DFT, layer by layer.

The module is tested directly with Qiskit ``Statevector`` (the executor is not needed), against an
independent NumPy reference that applies the same gates to a state vector.
"""

from math import pi

import numpy as np
import pytest
from qiskit import QuantumCircuit
from qiskit.circuit.library import QFTGate
from qiskit.quantum_info import Operator, Statevector

from backend.app.engine.games import qft

RNG = np.random.default_rng(1234)


# ---------------------------------------------------------------- helpers


def run(n: int, hidden, ops: list[str]) -> np.ndarray:
    """prepare + one fragment per op, like the executor does; returns the final statevector."""
    circuit = qft.prepare(n, hidden)
    for i, op in enumerate(ops):
        circuit.compose(qft.apply(op, n, hidden, ops[:i]), inplace=True)
    return Statevector(circuit).data


def np_h(state: np.ndarray, q: int, n: int) -> np.ndarray:
    psi = state.reshape([2] * n)  # axis 0 = qubit n-1 (little-endian index)
    axis = n - 1 - q
    a, b = np.take(psi, 0, axis=axis), np.take(psi, 1, axis=axis)
    return np.stack([(a + b) / np.sqrt(2), (a - b) / np.sqrt(2)], axis=axis).reshape(-1)


def np_cp(state: np.ndarray, theta: float, q1: int, q2: int) -> np.ndarray:
    idx = np.arange(state.size)
    both = ((idx >> q1) & 1) & ((idx >> q2) & 1)
    return state * np.where(both == 1, np.exp(1j * theta), 1.0)


def np_swap(state: np.ndarray, q1: int, q2: int) -> np.ndarray:
    idx = np.arange(state.size)
    b1, b2 = (idx >> q1) & 1, (idx >> q2) & 1
    swapped = idx ^ ((b1 ^ b2) << q1) ^ ((b1 ^ b2) << q2)
    return state[swapped]


def np_reference(amps: np.ndarray, n: int, layers: int, swap: bool) -> np.ndarray:
    """Textbook QFT on a NumPy state vector, stopped after `layers` layers."""
    state = amps.astype(complex)
    for layer in range(layers):
        j = n - 1 - layer
        state = np_h(state, j, n)
        for m in reversed(range(j)):
            state = np_cp(state, pi / 2 ** (j - m), j, m)
    if swap:
        for i in range(n // 2):
            state = np_swap(state, i, n - 1 - i)
    return state


def dft(amps: np.ndarray) -> np.ndarray:
    """b_y = 1/sqrt(N) sum_t a_t exp(+2 pi i t y / N)."""
    return np.fft.ifft(amps) * np.sqrt(amps.size)


def random_samples(n: int) -> list[float]:
    return RNG.normal(size=2**n).tolist()


FULL = lambda n: ["qft_layer"] * n + ["swap"]  # noqa: E731


# ---------------------------------------------------------------- the tune


@pytest.mark.parametrize("n", [7, 8])
def test_prepare_loads_the_normalised_tune(n: int) -> None:
    tune = {"notes": [3, 10]}
    state = Statevector(qft.prepare(n, tune)).data
    t = np.arange(2**n)
    expected = np.cos(2 * pi * 3 * t / 2**n) + np.cos(2 * pi * 10 * t / 2**n)
    np.testing.assert_allclose(state, expected / np.linalg.norm(expected), atol=1e-10)


def test_tune_formats_are_equivalent() -> None:
    n = 7
    a = qft.amplitudes(n, {"notes": [5]})
    np.testing.assert_allclose(a, qft.amplitudes(n, [5]))
    np.testing.assert_allclose(a, qft.amplitudes(n, {"samples": qft.signal(n, [5]).tolist()}))


@pytest.mark.parametrize(
    "hidden",
    [{"notes": []}, {"notes": [0]}, {"notes": [64]}, {"samples": [1.0] * 100}, {"samples": [0.0] * 128}, {}],
)
def test_bad_tunes_are_rejected(hidden) -> None:
    with pytest.raises(ValueError):
        qft.parse_tune(hidden, 7)


# ---------------------------------------------------------------- full QFT = DFT


@pytest.mark.parametrize("n", [7, 8])
@pytest.mark.parametrize("kind", ["notes", "samples", "complex"])
def test_full_qft_equals_dft(n: int, kind: str) -> None:
    if kind == "notes":
        hidden = {"notes": sorted(RNG.choice(np.arange(1, 2 ** (n - 1)), size=3, replace=False).tolist())}
        amps = qft.amplitudes(n, hidden)
        out = run(n, hidden, FULL(n))
    elif kind == "samples":
        hidden = {"samples": random_samples(n)}
        amps = qft.amplitudes(n, hidden)
        out = run(n, hidden, FULL(n))
    else:
        # The fragments are correct for any input, not only real tunes.
        amps = RNG.normal(size=2**n) + 1j * RNG.normal(size=2**n)
        amps /= np.linalg.norm(amps)
        circuit = QuantumCircuit(n)
        circuit.initialize(amps)
        ops = FULL(n)
        for i, op in enumerate(ops):
            circuit.compose(qft.apply(op, n, None, ops[:i]), inplace=True)
        out = Statevector(circuit).data
    np.testing.assert_allclose(out, dft(amps), atol=1e-9)


@pytest.mark.parametrize("n", [7, 8])
def test_full_circuit_equals_qiskit_qft(n: int) -> None:
    ours = QuantumCircuit(n)
    ops = FULL(n)
    for i, op in enumerate(ops):
        ours.compose(qft.apply(op, n, None, ops[:i]), inplace=True)
    reference = QuantumCircuit(n)
    reference.append(QFTGate(n), range(n))
    assert Operator(ours).equiv(Operator(reference))


@pytest.mark.parametrize("n", [7, 8])
def test_measured_note_is_found(n: int) -> None:
    hidden = {"notes": [6]}
    probs = np.abs(run(n, hidden, FULL(n))) ** 2
    # A single cosine: half the probability at k, half at N - k, nothing elsewhere.
    assert probs[6] == pytest.approx(0.5)
    assert probs[2**n - 6] == pytest.approx(0.5)
    best = int(np.argmax(probs))
    assert qft.is_correct(format(best, f"0{n}b"), hidden)


# ---------------------------------------------------------------- partial QFT


@pytest.mark.parametrize("n", [7, 8])
@pytest.mark.parametrize("swap", [False, True])
def test_every_partial_qft_matches_reference(n: int, swap: bool) -> None:
    hidden = {"samples": random_samples(n)}
    amps = qft.amplitudes(n, hidden)
    for layers in range(n + 1):
        ops = ["qft_layer"] * layers + (["swap"] if swap else [])
        np.testing.assert_allclose(run(n, hidden, ops), np_reference(amps, n, layers, swap), atol=1e-9)


def test_without_swap_the_answer_is_bit_reversed() -> None:
    n = 7
    hidden = {"notes": [3]}  # 3 = 0000011 -> reversed 1100000 = 96
    probs = np.abs(run(n, hidden, ["qft_layer"] * n)) ** 2
    assert {int(i) for i in np.flatnonzero(probs > 1e-9)} == {96, int(format(125, "07b")[::-1], 2)}


def test_swap_twice_cancels() -> None:
    n = 7
    hidden = {"samples": random_samples(n)}
    np.testing.assert_allclose(run(n, hidden, ["swap", "swap"]), qft.amplitudes(n, hidden), atol=1e-9)


# ---------------------------------------------------------------- gates


@pytest.mark.parametrize("n", [7, 8, 10])
def test_gate_counts(n: int) -> None:
    for layer in range(n):
        ops = dict(qft.layer_circuit(layer, n).count_ops())
        j = n - 1 - layer
        assert ops == ({"h": 1, "cp": j} if j else {"h": 1})
    assert dict(qft.swap_circuit(n).count_ops()) == {"swap": n // 2}

    circuit = QuantumCircuit(n)
    ops = FULL(n)
    for i, op in enumerate(ops):
        circuit.compose(qft.apply(op, n, None, ops[:i]), inplace=True)
    assert dict(circuit.count_ops()) == qft.gate_count(n)
    assert sum(qft.meta(n, [1])["gates_per_layer"]) == n + n * (n - 1) // 2


def test_prepare_is_separate_from_the_algorithm() -> None:
    assert set(qft.prepare(7, [1]).count_ops()) == {"state_preparation"}


# ---------------------------------------------------------------- operations


def test_measure_is_an_empty_fragment() -> None:
    assert qft.apply("measure", 7, None, []).size() == 0


@pytest.mark.parametrize(
    "ops",
    [
        ["oracle"],
        ["qft_layer"] * 8,
        ["measure", "qft_layer"],
        ["qft_layer"] * 7 + ["swap", "swap", "measure"],
    ],
)
def test_invalid_ops_are_rejected(ops: list[str]) -> None:
    with pytest.raises(ValueError):
        qft.validate_ops(ops, 7)


@pytest.mark.parametrize(
    "ops",
    [[], ["measure"], ["swap", "qft_layer", "measure"], ["qft_layer"] * 3 + ["measure"], FULL(7) + ["measure"]],
)
def test_valid_ops_are_allowed(ops: list[str]) -> None:
    qft.validate_ops(ops, 7)


def test_unknown_op_in_apply_is_rejected() -> None:
    with pytest.raises(ValueError):
        qft.apply("diffuser", 7)


# ---------------------------------------------------------------- answers


def test_is_correct_accepts_mirror_bins() -> None:
    n = 7
    hidden = {"notes": [5, 20]}
    for y, ok in [(5, True), (123, True), (20, True), (108, True), (6, False), (0, False), (64, False)]:
        assert qft.is_correct(format(y, "07b"), hidden) is ok


def test_voice_notes_are_the_strongest_bins() -> None:
    n = 7
    t = np.arange(2**n)
    samples = 1.0 * np.sin(2 * pi * 9 * t / 128) + 0.8 * np.sin(2 * pi * 18 * t / 128) + 0.1 * np.sin(2 * pi * 40 * t / 128)
    assert qft.tune_notes(n, {"samples": samples.tolist()}) == (9, 18)


def test_meta() -> None:
    info = qft.meta(7, [3, 10])
    assert info["n_layers"] == 7
    assert info["max_ops"] == 9
    assert info["correct_order"] == ["qft_layer"] * 7 + ["swap", "measure"]
    assert info["gates_per_layer"] == [7, 6, 5, 4, 3, 2, 1]
    assert info["total_gates"] == 7 + 21 + 3
    assert info["notes"] == [3, 10]
