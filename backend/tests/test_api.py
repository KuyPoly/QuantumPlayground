"""The algorithm routes exist, validate input, and report that they are not built yet."""

import pytest
from fastapi.testclient import TestClient


@pytest.mark.parametrize("game", ["grover", "bv", "qft"])
def test_route_is_placeholder(client: TestClient, game: str) -> None:
    response = client.post(f"/api/{game}", json={"n_qubits": 7})
    assert response.status_code == 501


@pytest.mark.parametrize("n_qubits", [5, 11])
def test_qubit_range_is_validated(client: TestClient, n_qubits: int) -> None:
    response = client.post("/api/grover", json={"n_qubits": n_qubits})
    assert response.status_code == 422
