import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app.engine.games import qft
from app.engine.numpy_sim import NumpySimulator


@pytest.mark.parametrize("n", [7, 8])
def test_qft_api_full_run_matches_numpy_and_samples_correct_notes(client: TestClient, n: int):
    tune = {"notes": [5, 20]}
    ops = ["qft_layer"] * n + ["swap", "measure"]
    shots = 1024
    response = client.post("/api/qft", json={
        "n_qubits": n, "tune": tune, "ops": ops, "shots": shots, "seed": 21,
    })
    assert response.status_code == 200, response.text
    body = response.json()

    reference = NumpySimulator.simulate_qft(qft.amplitudes(n, tune), n, ops)
    assert [step["op"] for step in body["steps"]] == ops
    for actual, expected in zip(body["steps"], reference["steps"], strict=True):
        np.testing.assert_allclose(actual["probabilities"], expected["probabilities"], atol=1e-9, rtol=0)
    ideal = body["final"]["ideal"]
    np.testing.assert_allclose(ideal["probabilities"], reference["final_probabilities"], atol=1e-9, rtol=0)
    assert sum(ideal["counts"].values()) == shots
    assert body["answer"] == max(ideal["counts"], key=ideal["counts"].get)
    for bits, count in ideal["counts"].items():
        assert count / shots == pytest.approx(reference["final_probabilities"][int(bits, 2)], abs=0.07)
    assert body["success_rate"] == {"ideal": 1.0, "noisy": None}
    assert body["meta"]["notes"] == [5, 20]
    assert body["classical"] == {"answer": "5", "steps": (2**n)**2}
    assert body["circuit"]["gate_counts"] == qft.gate_count(n)


@pytest.mark.parametrize("wrapped", [False, True])
def test_qft_api_partial_run_accepts_samples_and_fft(client: TestClient, wrapped: bool):
    n = 7
    size = 2**n
    samples = (2 + np.sin(2 * np.pi * 9 * np.arange(size) / size)).tolist()
    ops = ["qft_layer", "swap", "qft_layer"]
    request = {
        "tune": {"samples": samples} if wrapped else samples, "ops": ops,
        "classical_algorithm": "fft", "shots": 256, "seed": 4,
    }
    response = client.post("/api/qft", json=request)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["classical"] == {"answer": "9", "steps": n * size}
    assert body["final"] == {"ideal": None, "noisy": None}
    assert body["answer"] is None
    assert "notes" not in body["meta"]
    reference = NumpySimulator.simulate_qft(qft.amplitudes(n, {"samples": samples}), n, ops)
    for actual, expected in zip(body["steps"], reference["steps"], strict=True):
        np.testing.assert_allclose(actual["probabilities"], expected["probabilities"], atol=1e-9, rtol=0)

    response = client.post("/api/qft", json={**request, "ops": ops + ["measure"], "include_classical": False})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["classical"] is None
    counts = body["final"]["ideal"]["counts"]
    correct_shots = sum(count for bits, count in counts.items() if qft.fold(int(bits, 2), n) == 9)
    assert body["success_rate"]["ideal"] == correct_shots / 256
    assert body["meta"]["notes"] == [9]


def test_qft_api_gate_noise_excludes_tune_preparation(client: TestClient):
    request = {
        "tune": {"notes": [5]}, "shots": 512, "seed": 21, "include_classical": False,
        "noise": {"profile": "custom", "channels": [{"type": "depolarizing", "level": "high"}]},
    }
    samples = [0.0] * 128
    samples[85] = 1.0
    response = client.post("/api/qft", json={**request, "tune": samples, "ops": ["measure"]})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["circuit"]["gate_counts"] == {}
    assert body["final"]["noisy"]["counts"] == body["final"]["ideal"]["counts"] == {"1010101": 512}

    response = client.post("/api/qft", json={**request, "ops": ["qft_layer"] * 7 + ["swap", "measure"]})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["success_rate"]["ideal"] == 1.0
    assert body["success_rate"]["noisy"] < 1.0
    assert sum(body["final"]["noisy"]["counts"].values()) == 512
    assert body["final"]["noisy"]["success_rate"] == body["success_rate"]["noisy"]


@pytest.mark.parametrize("scale", [1e-300, 1e300])
def test_qft_api_accepts_finite_samples_at_extreme_scales(client: TestClient, scale: float):
    samples = (scale * np.cos(2 * np.pi * 5 * np.arange(128) / 128)).tolist()
    response = client.post("/api/qft", json={
        "tune": samples, "ops": ["qft_layer"], "classical_algorithm": "fft",
        "noise": {"profile": "low"},
    })
    assert response.status_code == 200, response.text
    body = response.json()
    assert sum(body["steps"][0]["probabilities"]) == pytest.approx(1)
    assert body["classical"]["answer"] == "5"
    assert body["noise"]["profile"] == "low-noise"


@pytest.mark.parametrize("invalid", [
    {"n_qubits": 6}, {"n_qubits": 11},
    {"ops": ["oracle"]}, {"ops": ["qft_layer"] * 8}, {"ops": ["swap"] * 10},
    {"ops": ["measure", "swap"]}, {"ops": ["measure", "measure"]},
    {"tune": {"notes": [64]}}, {"tune": {"notes": [2], "samples": [1]}},
    {"tune": {"notes": [True]}}, {"tune": {"notes": [5.25]}},
    {"tune": {"samples": [1]}}, {"tune": [0] * 128}, {"tune": [1] * 128},
    {"classical_algorithm": "other"},
    {"seed": -1}, {"seed": 2**64},
])
def test_qft_api_rejects_invalid_requests(client: TestClient, invalid: dict):
    response = client.post("/api/qft", json={"tune": {"notes": [5]}, **invalid})
    assert response.status_code == 422, response.text
