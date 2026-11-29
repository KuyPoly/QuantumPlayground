# P-7 simulator validation

The [cross-validation suite](../backend/tests/test_vs_numpy.py) runs the shared Qiskit executor with ideal settings and compares it with the NumPy reference. It covers Grover search, Bernstein–Vazirani (BV), and the Quantum Fourier Transform (QFT) at both ends of the supported qubit range.

Each case compares the full answer-register probability vector after every gate operation and at final measurement. The maximum absolute difference must be below `1e-9`. For BV, the answer register excludes the oracle ancilla. For QFT, the NumPy reference builds the input signal from two cosine waves at bins 5 and 20.

Each case also takes 4,096 Aer shots with seed 21. For every outcome, including outcomes with zero observed counts, the sampled frequency must differ from the NumPy probability `p` by less than `6 × sqrt(p × (1 − p) / 4096) + 1 / 4096`. This is six binomial standard deviations plus one shot to account for discrete counts. The test also checks the total shot count and the width of each measured bit string.

## Results

All six cases passed on Python 3.13.1 with NumPy 2.5.5, Qiskit 2.6.2, and Qiskit Aer 0.18.4. The full backend suite passed all 174 tests. Sampling errors below are shown as probability differences rounded to six decimal places.

| Game | Qubits | Max ideal probability error | Max sampling error |
| --- | ---: | ---: | ---: |
| Grover | 7 | `7.772e-16` | `0.010274` |
| Grover | 10 | `1.735e-17` | `0.002220` |
| Bernstein–Vazirani | 7 | `1.110e-16` | `0.000000` |
| Bernstein–Vazirani | 10 | `2.220e-16` | `0.000000` |
| QFT | 7 | `3.601e-15` | `0.007080` |
| QFT | 10 | `5.275e-14` | `0.007080` |

## Reproduce

Run from `backend/` with the project virtual environment active.

```sh
python -m pytest -v -s tests/test_vs_numpy.py
```
