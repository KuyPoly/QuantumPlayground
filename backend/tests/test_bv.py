"""Tests for engine/games/bv.py"""

import numpy as np
import pytest
from qiskit.quantum_info import Statevector

from app.engine.games import bv
from app.engine.qiskit_sim import QiskitSimulator


def random_secrets(n: int, count: int = 20) -> list[str]:
    rng = np.random.default_rng(n)
    picks = {"".join(rng.choice(["0", "1"], size=n)) for _ in range(count)}
    return sorted(picks | {"0" * n, "1" * n, "1" + "0" * (n - 1)})


def answer_probabilities(ops: list[str], secret: str) -> np.ndarray:
    """Exact probabilities of the n answer qubits (ancilla traced out)."""
    n = len(secret)
    qc = bv.prepare(n, secret)
    for op in ops:
        qc.compose(bv.apply(op, n, secret), inplace=True)
    return Statevector(qc).probabilities(qargs=range(n))


def p_secret(ops: list[str], secret: str) -> float:
    return answer_probabilities(ops, secret)[int(secret, 2)]


@pytest.mark.parametrize("n", [7, 10])
def test_correct_order_recovers_every_secret(n):
    for secret in random_secrets(n):
        assert p_secret(bv.CORRECT_ORDER, secret) == pytest.approx(1.0), secret


def test_correct_order_uses_one_query():
    assert bv.CORRECT_ORDER.count("oracle") == 1


@pytest.mark.parametrize(
    "ops",
    [
        ["oracle", "measure"],  # no H at all: inputs stay |0...0>
        ["h_all", "oracle", "measure"],  # forgot the last H: uniform spread
        ["oracle", "h_all", "measure"],  # query before superposition learns nothing
        ["h_all", "h_all", "oracle", "measure"],
        ["h_all", "h_all", "measure"],  # never asked the oracle
    ],
)
@pytest.mark.parametrize("n", [7, 10])
def test_wrong_orders_do_not_find_the_secret(ops, n):
    # All-zero secret is skipped: |0...0> is "right" by luck for several wrong orders.
    for secret in random_secrets(n):
        if "1" in secret:
            assert p_secret(ops, secret) < 0.01, (ops, secret)


def test_oracle_is_one_cnot_per_one_bit():
    secret = "1011001"
    gates = bv.apply("oracle", 7, secret).data
    assert all(g.operation.name == "cx" for g in gates)
    assert len(gates) == secret.count("1")


def test_executor_measures_answer_register_only():
    secret = "1011001"
    result = QiskitSimulator(shots=256).execute(bv, 7, secret, bv.CORRECT_ORDER, seed=1)
    assert result["answer"] == secret
    assert result["success_rate"]["ideal"] == 1.0
    assert len(result["steps"][-1]["probabilities"]) == 2**7  # ancilla not included
    assert "measurement_qubits" not in result["meta"]


@pytest.mark.parametrize("bad", [("swap", "1011001"), ("h_all", "101"), ("h_all", "10110x1")])
def test_rejects_bad_input(bad):
    op, secret = bad
    with pytest.raises(ValueError):
        bv.apply(op, 7, secret)
