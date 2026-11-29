"""P8 noise sweep API, caching, and six-qubit reference values."""

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.engine import noise_sweep


@pytest.mark.parametrize(("alg", "gates", "at_one_per_mille", "at_one_percent"), [
    ("grover", pytest.approx(2706, abs=30), 0.171, 0.016),
    ("bv", 18, 0.991, 0.914),
    ("qft", 90, 0.947, 0.586),
])
def test_six_qubit_depolarizing_reference(alg, gates, at_one_per_mille, at_one_percent):
    sweep = noise_sweep.get_noise_sweep(alg, 6, "depolarizing")
    assert sweep.gates == gates
    assert sweep.eps[4] == pytest.approx(0.001)
    assert sweep.eps[8] == pytest.approx(0.01)
    assert sweep.success[4] == pytest.approx(at_one_per_mille, abs=0.02)
    assert sweep.success[8] == pytest.approx(at_one_percent, abs=0.02)


@pytest.mark.parametrize("channel", ["depolarizing", "bit-flip", "phase-flip", "readout"])
def test_noise_sweep_response(client: TestClient, channel: str):
    response = client.get("/api/noise", params={"alg": "bv", "n": 8, "channel": channel})
    assert response.status_code == 200, response.text
    body = response.json()
    assert set(body) == {"alg", "n", "channel", "gates", "ideal", "eps", "success"}
    assert (body["alg"], body["n"], body["channel"]) == ("bv", 8, channel)
    assert body["gates"] == 24
    assert body["ideal"] == pytest.approx(1)
    np.testing.assert_allclose(body["eps"], np.geomspace(1e-4, 1e-1, 13))
    assert len(body["success"]) == 13
    assert all(0 <= p <= 1 for p in body["success"])
    assert body["success"][0] > body["success"][-1]
    if channel == "readout":
        np.testing.assert_allclose(body["success"], [(1 - rate) ** 8 for rate in body["eps"]])


def test_noise_sweep_cache_uses_all_three_parameters(client: TestClient, monkeypatch):
    monkeypatch.setattr(noise_sweep, "_sweeps", {})
    calculate = noise_sweep._calculate_sweep
    calls = []

    def track(alg, n, channel):
        calls.append((alg, n, channel))
        return calculate(alg, n, channel)

    monkeypatch.setattr(noise_sweep, "_calculate_sweep", track)
    keys = [("bv", 7, "readout"), ("qft", 7, "readout"), ("bv", 8, "readout"), ("bv", 7, "bit-flip")]
    for alg, n, channel in keys:
        params = {"alg": alg, "n": n, "channel": channel}
        first = client.get("/api/noise", params=params)
        second = client.get("/api/noise", params=params)
        assert first.status_code == second.status_code == 200
        assert first.json() == second.json()
    assert calls == keys


def test_noise_sweep_retries_after_failed_calculation(monkeypatch):
    monkeypatch.setattr(noise_sweep, "_sweeps", {})
    calculate = noise_sweep._calculate_sweep
    key = ("bv", 7, "readout")

    def fail(*args):
        raise RuntimeError("simulator failed")

    monkeypatch.setattr(noise_sweep, "_calculate_sweep", fail)
    with pytest.raises(RuntimeError, match="simulator failed"):
        noise_sweep.get_noise_sweep(*key)
    monkeypatch.setattr(noise_sweep, "_calculate_sweep", calculate)
    assert noise_sweep.get_noise_sweep(*key).ideal == pytest.approx(1)


@pytest.mark.parametrize("invalid", [
    {"n": 6}, {"n": 9}, {"n": 7.5}, {"alg": "missing"}, {"channel": "ideal"},
])
def test_noise_sweep_rejects_invalid_parameters(client: TestClient, invalid):
    response = client.get("/api/noise", params={"alg": "bv", "n": 7, "channel": "readout", **invalid})
    assert response.status_code == 422
