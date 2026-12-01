
"""Tests for the algorithm API routes."""

import pytest
from fastapi.testclient import TestClient


def test_grover_api_includes_classical_result(client: TestClient) -> None:
    response = client.post(
        "/api/grover",
        json={
            "n_qubits": 7,
            "target": 5,
            "ops": ["oracle", "diffuser", "measure"],
            "include_classical": True,
            "seed": 42,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["classical"]["answer"] == "0000101"
    assert data["classical"]["steps"] == 6


def test_grover_api_can_disable_classical_result(client: TestClient) -> None:
    response = client.post(
        "/api/grover",
        json={
            "n_qubits": 7,
            "target": 5,
            "ops": ["oracle", "diffuser", "measure"],
            "include_classical": False,
            "seed": 42,
        },
    )

    assert response.status_code == 200
    assert response.json()["classical"] is None


@pytest.mark.parametrize("n_qubits", [6, 11])
def test_grover_qubit_range_is_validated(
    client: TestClient,
    n_qubits: int,
) -> None:
    response = client.post(
        "/api/grover",
        json={
            "n_qubits": n_qubits,
            "target": 5,
        },
    )

    assert response.status_code == 422


def test_grover_unknown_operation_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/grover",
        json={
            "n_qubits": 7,
            "target": 5,
            "ops": ["unknown_operation"],
        },
    )

    assert response.status_code == 422

def test_bv_api_includes_classical_result(client: TestClient) -> None:
    response = client.post(
        "/api/bv",
        json={
            "n_qubits": 7,
            "secret": "1010011",
            "ops": ["h_all", "oracle", "h_all", "measure"],
            "include_classical": True,
            "seed": 42,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["classical"]["answer"] == "1010011"
    assert data["classical"]["steps"] == 7


def test_bv_api_can_disable_classical_result(client: TestClient) -> None:
    response = client.post(
        "/api/bv",
        json={
            "n_qubits": 7,
            "secret": "1010011",
            "ops": ["h_all", "oracle", "h_all", "measure"],
            "include_classical": False,
            "seed": 42,
        },
    )

    assert response.status_code == 200
    assert response.json()["classical"] is None


def test_bv_api_returns_correct_quantum_answer(client: TestClient) -> None:
    response = client.post(
        "/api/bv",
        json={
            "n_qubits": 7,
            "secret": "1010011",
            "ops": ["h_all", "oracle", "h_all", "measure"],
            "seed": 42,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["answer"] == "1010011"
    assert data["success_rate"]["ideal"] == 1.0


def test_bv_api_rejects_invalid_secret_length(client: TestClient) -> None:
    response = client.post(
        "/api/bv",
        json={
            "n_qubits": 7,
            "secret": "101",
        },
    )

    assert response.status_code == 422


def test_bv_api_rejects_invalid_operation(client: TestClient) -> None:
    response = client.post(
        "/api/bv",
        json={
            "n_qubits": 7,
            "secret": "1010011",
            "ops": ["unknown_operation"],
        },
    )

    assert response.status_code == 422


def test_bv_secret_is_n_fair_bits(client: TestClient) -> None:
    secrets = [client.get("/api/bv/secret", params={"n": 7}).json()["secret"] for _ in range(200)]

    assert all(len(s) == 7 and set(s) <= {"0", "1"} for s in secrets)
    # H + measure: each bit is 1 about half the time (200 draws, wide margin to stay non-flaky).
    for i in range(7):
        ones = sum(s[i] == "1" for s in secrets)
        assert 60 < ones < 140


@pytest.mark.parametrize("n", [6, 11])
def test_bv_secret_rejects_bad_qubit_count(client: TestClient, n: int) -> None:
    assert client.get("/api/bv/secret", params={"n": n}).status_code == 422
