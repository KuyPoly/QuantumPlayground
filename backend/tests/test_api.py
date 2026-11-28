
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
