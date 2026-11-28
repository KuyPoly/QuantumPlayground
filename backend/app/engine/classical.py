
"""Classical algorithms used as competitors in Quantum Playground."""

import cmath
import math


def grover_classical(n: int, target: int) -> dict:
    """
    Find the target using classical linear search.

    Args:
        n: Number of qubits. Search space contains 2^n items.
        target: Target index to find.

    Returns:
        Dictionary containing the answer and number of steps.
    """
    if n < 1:
        raise ValueError("Number of qubits must be at least 1.")

    search_space_size = 2**n

    if not 0 <= target < search_space_size:
        raise ValueError(
            f"Target must be between 0 and {search_space_size - 1}."
        )

    steps = 0

    # Check each item sequentially until the target is found.
    for candidate in range(search_space_size):
        steps += 1

        if candidate == target:
            return {
                "answer": format(candidate, f"0{n}b"),
                "steps": steps,
            }

    # This should never happen because the target was validated.
    raise RuntimeError("Target was not found.")



def bv_classical(n: int, secret: str) -> dict:
    """
    Discover the hidden bit string using classical BV oracle queries.

    Each query checks one bit of the secret, so n queries are required.

    Args:
        n: Number of bits in the secret.
        secret: Hidden binary string.

    Returns:
        Dictionary containing the discovered answer and query count.
    """
    if n < 1:
        raise ValueError("Number of bits must be at least 1.")

    if len(secret) != n or any(bit not in "01" for bit in secret):
        raise ValueError("Secret must be a binary string of length n.")

    answer = []
    steps = 0

    # Query the oracle using one basis vector per bit.
    for i in range(n):
        query = ["0"] * n
        query[i] = "1"

        # Oracle: f(x) = x · secret (mod 2)
        response = sum(
            int(query[j]) * int(secret[j])
            for j in range(n)
        ) % 2

        answer.append(str(response))
        steps += 1

    return {
        "answer": "".join(answer),
        "steps": steps,
    }


def _fourier_samples(samples: list[float], ignore_dc: bool) -> list[float]:
    if not samples or not all(math.isfinite(value) for value in samples):
        raise ValueError("Samples must contain at least one value and all values must be finite.")
    scale = max(abs(value) for value in samples)
    if scale == 0:
        return samples
    offset = samples[0] / scale if ignore_dc else 0.0
    return [value / scale - offset for value in samples]


def _dominant_frequency(spectrum: list[complex], ignore_dc: bool) -> int:
    # Real samples have mirrored bins. Represent each pair by the lower bin.
    start = int(ignore_dc)
    magnitudes = [abs(value) for value in spectrum[start : len(spectrum) // 2 + 1]]
    peak = max(magnitudes, default=0.0)
    if peak == 0.0:
        return 0
    return next(
        k for k, magnitude in enumerate(magnitudes, start)
        if math.isclose(magnitude, peak, rel_tol=1e-10)
    )


def dft_classical(samples: list[float], *, ignore_dc: bool = False) -> dict:
    """
    Calculate the Discrete Fourier Transform using the direct method.

    Returns the index of the strongest frequency component and
    the theoretical operation count N^2.
    """
    samples = _fourier_samples(samples, ignore_dc)
    n = len(samples)

    # Direct DFT: X[k] = sum(x[j] * e^(-2πijk/N))
    spectrum = []

    for k in range(n):
        value = sum(
            samples[j] * cmath.exp(-2j * math.pi * k * j / n)
            for j in range(n)
        )
        spectrum.append(value)

    return {
        "answer": str(_dominant_frequency(spectrum, ignore_dc)),
        "steps": n * n,
    }


def fft_classical(samples: list[float], *, ignore_dc: bool = False) -> dict:
    """
    Calculate the Discrete Fourier Transform using radix-2 FFT.

    Returns the index of the strongest frequency component and
    the theoretical operation count N * log2(N).
    """
    samples = _fourier_samples(samples, ignore_dc)
    n = len(samples)

    if n & (n - 1) != 0:
        raise ValueError("FFT requires the number of samples to be a power of 2.")

    # Convert samples to complex numbers.
    spectrum = [complex(value) for value in samples]

    # Bit-reversal permutation.
    bits = int(math.log2(n))

    for i in range(n):
        reversed_i = int(format(i, f"0{bits}b")[::-1], 2) if bits else 0

        if i < reversed_i:
            spectrum[i], spectrum[reversed_i] = (
                spectrum[reversed_i],
                spectrum[i],
            )

    # Iterative Cooley-Tukey FFT.
    size = 2

    while size <= n:
        half_size = size // 2
        angle = -2 * math.pi / size
        root = cmath.exp(1j * angle)

        for start in range(0, n, size):
            factor = 1 + 0j

            for j in range(half_size):
                even = spectrum[start + j]
                odd = factor * spectrum[start + j + half_size]

                spectrum[start + j] = even + odd
                spectrum[start + j + half_size] = even - odd

                factor *= root

        size *= 2

    return {
        "answer": str(_dominant_frequency(spectrum, ignore_dc)),
        "steps": n * bits,
    }
