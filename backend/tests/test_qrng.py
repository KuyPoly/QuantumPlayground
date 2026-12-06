import pytest
from fastapi.testclient import TestClient

from app.api.qrng import quantum_int


def test_random_covers_every_chest_and_stays_in_range(client: TestClient) -> None:
    values = [client.get("/api/random", params={"max_value": 4}).json()["value"] for _ in range(200)]

    assert set(values) == {0, 1, 2, 3}
    # H + measure: each of the 4 outcomes comes up about 50 times in 200 (wide margin to stay non-flaky).
    for v in range(4):
        assert 20 < values.count(v) < 85


def test_non_power_of_two_never_goes_past_the_max() -> None:
    # 5 tunes need 3 qubits (8 outcomes): 5, 6 and 7 must be thrown away.
    values = [quantum_int(5) for _ in range(200)]

    assert set(values) == {0, 1, 2, 3, 4}


def test_grover_size_at_7_qubits_is_in_range(client: TestClient) -> None:
    value = client.get("/api/random", params={"max_value": 128}).json()["value"]

    assert 0 <= value < 128


@pytest.mark.parametrize("max_value", [1, 2**10 + 1])
def test_random_rejects_bad_max(client: TestClient, max_value: int) -> None:
    assert client.get("/api/random", params={"max_value": max_value}).status_code == 422
