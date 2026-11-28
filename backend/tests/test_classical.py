import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest

from app.engine.classical import grover_classical
from app.engine.classical import bv_classical
from app.engine.classical import dft_classical, fft_classical


def test_linear_search_first_item():
    result = grover_classical(n=3, target=0)

    assert result["answer"] == "000"
    assert result["steps"] == 1


def test_linear_search_middle_item():
    result = grover_classical(n=3, target=3)

    assert result["answer"] == "011"
    assert result["steps"] == 4


def test_linear_search_last_item():
    result = grover_classical(n=3, target=7)

    assert result["answer"] == "111"
    assert result["steps"] == 8


def test_linear_search_invalid_target():
    with pytest.raises(ValueError):
        grover_classical(n=3, target=8)


def test_linear_search_invalid_qubits():
    with pytest.raises(ValueError):
        grover_classical(n=0, target=0)


def test_bv_classical_seven_bits():
    result = bv_classical(n=7, secret="1011010")

    assert result["answer"] == "1011010"
    assert result["steps"] == 7


def test_bv_classical_ten_bits():
    result = bv_classical(n=10, secret="1101011010")

    assert result["answer"] == "1101011010"
    assert result["steps"] == 10


def test_bv_classical_all_zeros():
    result = bv_classical(n=7, secret="0000000")

    assert result["answer"] == "0000000"
    assert result["steps"] == 7


def test_bv_classical_all_ones():
    result = bv_classical(n=7, secret="1111111")

    assert result["answer"] == "1111111"
    assert result["steps"] == 7


def test_bv_classical_invalid_secret_length():
    import pytest

    with pytest.raises(ValueError):
        bv_classical(n=7, secret="101")


def test_bv_classical_invalid_secret_characters():
    import pytest

    with pytest.raises(ValueError):
        bv_classical(n=7, secret="10110A0")


def test_bv_classical_invalid_qubits():
    import pytest

    with pytest.raises(ValueError):
        bv_classical(n=0, secret="")


def test_dft_classical():
    samples = [1, 0, 0, 0]

    result = dft_classical(samples)

    assert result["answer"] == "0"
    assert result["steps"] == 16


def test_fft_classical():
    samples = [1, 0, 0, 0]

    result = fft_classical(samples)

    assert result["answer"] == "0"
    assert result["steps"] == 8


def test_dft_step_count():
    samples = [1] * 8

    result = dft_classical(samples)

    assert result["steps"] == 64


def test_fft_step_count():
    samples = [1] * 8

    result = fft_classical(samples)

    assert result["steps"] == 24


def test_fft_non_power_of_two():
    import pytest

    with pytest.raises(ValueError):
        fft_classical([1, 2, 3])


def test_dft_empty_samples():
    import pytest

    with pytest.raises(ValueError):
        dft_classical([])


def test_fft_empty_samples():
    import pytest

    with pytest.raises(ValueError):
        fft_classical([])
