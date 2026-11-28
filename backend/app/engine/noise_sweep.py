"""Exact, cached noise curves for the Compare board."""

from concurrent.futures import Future
from dataclasses import dataclass
from threading import Lock

import numpy as np
from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import DensityMatrix, Statevector
from qiskit_aer import AerSimulator
from qiskit_aer.noise import NoiseModel

from app.engine.games import bv, grover, qft
from app.engine.noise import add_noise_channel, readout_error

ERROR_RATES = tuple(np.geomspace(1e-4, 1e-1, 13).tolist())
_GAMES = {"grover": grover, "bv": bv, "qft": qft}
_CHANNELS = {"depolarizing", "bit-flip", "phase-flip", "readout"}


@dataclass(frozen=True)
class NoiseSweep:
    alg: str
    n: int
    channel: str
    gates: int
    ideal: float
    eps: tuple[float, ...]
    success: tuple[float, ...]


_sweeps: dict[tuple[str, int, str], Future[NoiseSweep]] = {}
_cache_lock = Lock()


def get_noise_sweep(alg: str, n: int, channel: str) -> NoiseSweep:
    """Compute each valid key once per process, including concurrent requests."""
    if alg not in _GAMES or n not in (6, 7, 8) or channel not in _CHANNELS:
        raise ValueError("Unsupported noise sweep algorithm, qubit count, or channel.")

    key = (alg, n, channel)
    with _cache_lock:
        pending = _sweeps.get(key)
        if pending is None:
            pending = _sweeps[key] = Future()
            calculate = True
        else:
            calculate = False

    if calculate:
        try:
            pending.set_result(_calculate_sweep(alg, n, channel))
        except BaseException as exc:
            with _cache_lock:
                del _sweeps[key]
            pending.set_exception(exc)
            raise

    return pending.result()


def _standard_circuit(alg: str, n: int) -> tuple[QuantumCircuit, int, list[int]]:
    game = _GAMES[alg]
    if alg == "grover":
        hidden = 1
        ops = ["oracle", "diffuser"] * grover.meta(n, hidden)["optimal_rounds"]
    elif alg == "bv":
        hidden = "1" * n
        ops = bv.CORRECT_ORDER[:-1]
    else:
        hidden = qft.Tune(notes=(5,))
        ops = ["qft_layer"] * n + ["swap"]

    preparation = game.prepare(n, hidden)
    algorithm = QuantumCircuit(preparation.num_qubits)
    for index, op in enumerate(ops):
        fragment = qft.apply(op, n, hidden, ops[:index]) if alg == "qft" else game.apply(op, n, hidden)
        algorithm.compose(fragment, inplace=True)
    compiled = transpile(algorithm, basis_gates=["cx", "u"], optimization_level=0)

    circuit = QuantumCircuit(preparation.num_qubits)
    # Load the prepared state exactly before applying any noisy algorithm gates.
    circuit.set_density_matrix(DensityMatrix(Statevector.from_instruction(preparation)))
    circuit.compose(compiled, inplace=True)
    # The BV ancilla is outside the answer register.
    circuit.save_probabilities(range(n))
    correct = [y for y in range(2**n) if game.is_correct(format(y, f"0{n}b"), hidden)]
    return circuit, compiled.size(), correct


def _probabilities(circuit: QuantumCircuit, model: NoiseModel | None = None) -> np.ndarray:
    simulator = AerSimulator(
        method="density_matrix", noise_model=model, max_parallel_threads=2, fusion_threshold=1,
    )
    result = simulator.run(circuit, shots=1).result()
    return np.asarray(result.data(0)["probabilities"])


def _readout_success(probabilities: np.ndarray, n: int, correct: list[int], rate: float) -> float:
    # A saved state excludes readout errors. Sum the exact transitions from every
    # true outcome to each accepted reported outcome using Aer's readout matrix.
    keep, flip = readout_error(rate).probabilities[0]
    distances = np.array([
        [(true ^ reported).bit_count() for true in range(2**n)] for reported in correct
    ])
    return float(np.sum((flip**distances * keep**(n - distances)) @ probabilities))


def _calculate_sweep(alg: str, n: int, channel: str) -> NoiseSweep:
    circuit, gates, correct = _standard_circuit(alg, n)
    ideal_probabilities = _probabilities(circuit)
    ideal = float(np.clip(ideal_probabilities[correct].sum(), 0, 1))
    success = []
    for rate in ERROR_RATES:
        if channel == "readout":
            probability = _readout_success(ideal_probabilities, n, correct, rate)
        else:
            model = NoiseModel()
            add_noise_channel(model, channel, p1=rate, p2=rate, readout=rate)
            probability = _probabilities(circuit, model)[correct].sum()
        success.append(float(np.clip(probability, 0, 1)))
    return NoiseSweep(alg, n, channel, gates, ideal, ERROR_RATES, tuple(success))
