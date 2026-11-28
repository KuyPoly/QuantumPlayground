"""Basic checks for engine/grover.py. The full C-3 suite (sin² curve, overshooting) builds on these."""

import numpy as np
import pytest
from qiskit.quantum_info import Statevector

from app.engine import grover

N_QUBITS = 7


def state_after(ops: list[str], target: int, n: int = N_QUBITS) -> np.ndarray:
    qc = grover.prepare(n, target)
    for op in ops:
        qc.compose(grover.apply(op, n, target), inplace=True)
    return Statevector(qc).data


def test_oracle_flips_only_the_target():
    target = 37
    before = state_after([], target)
    after = state_after(["oracle"], target)
    expected = before.copy()
    expected[target] *= -1
    assert np.allclose(after, expected)


def test_optimal_rounds_find_the_target_and_measure_adds_no_gates():
    target = 100
    k = grover.meta(N_QUBITS, target)["optimal_rounds"]
    probs = np.abs(state_after(["oracle", "diffuser"] * k + ["measure"], target)) ** 2
    assert probs.argmax() == target
    assert probs[target] > 0.99
    assert grover.apply("measure", N_QUBITS, target).size() == 0


def test_meta_and_is_correct():
    m = grover.meta(N_QUBITS, 5)
    assert m["N"] == 128 and m["optimal_rounds"] == 8 and m["max_ops"] == 48
    assert grover.is_correct("0000101", 5)
    assert not grover.is_correct("0000100", 5)


def test_rejects_bad_input():
    with pytest.raises(ValueError):
        grover.apply("hadamard", N_QUBITS, 0)
    with pytest.raises(ValueError):
        grover.prepare(N_QUBITS, 128)
