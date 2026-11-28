"""Tests for the noise models (engine/noise.py)."""

from qiskit import QuantumCircuit, transpile
from qiskit_aer import AerSimulator

from app.engine.noise import build_noise_model, resolve_noise

SHOTS = 4000

# Run a circuit on Aer with a noise model, return the count like {"0": 43, "1": 3957}
def run(circuit, model):
    circuit = transpile(circuit, basis_gates=["u", "cx"], optimization_level=0)
    sim = AerSimulator(noise_model= model, seed_simulator = 42)
    return sim.run(circuit, shots= SHOTS).result().get_counts()

# Ideal = no noise model, and the config shows 0 rates
def test_ideal_has_no_noise():
    assert build_noise_model([], "low") is None
    assert resolve_noise("ideal")["rates"] == {"p1": 0.0, "p2": 0.0, "readout": 0.0}


# Bit flip: X makes the qubit 1, so ideally we always read "1"; with bit flip some "0"s appear
def test_bit_flip_flips_bits():
    qc = QuantumCircuit(1)
    qc.x(0)
    qc.measure_all()

    counts = run(qc, build_noise_model(["bit-flip"], "high"))
    assert counts.get("0", 0) > 0

def test_phase_flip_breaks_interference():
    qc = QuantumCircuit(1)
    qc.x(0)
    qc.measure_all()

    counts = run(qc, build_noise_model(["phase-flip"], "high"))
    assert counts == {"1":SHOTS}

    qc = QuantumCircuit(1)
    qc.h(0)
    qc.h(0)
    qc.measure_all()

    counts = run(qc, build_noise_model(["phase-flip"], "high"))
    assert counts.get("1", 0) > 0

# Readout: only measurement get noise, but the reading can still be wrong
def test_readout_only_touches_measurement():
    model = build_noise_model(["readout"], "high")
    assert model.noise_instructions == ["measure"]

    qc = QuantumCircuit(1)
    qc.x(0)
    qc.measure_all()

    counts = run(qc, model)
    assert counts.get("0", 0) > 0

# Compare if noisy actual have more noise than low
def test_noisy_hurt_more_than_low():
    qc = QuantumCircuit(3)
    qc.h(0)
    qc.cx(0,1)
    qc.cx(1,2)
    qc.measure_all()

    def success(counts):
        return (counts.get("000", 0) + counts.get("111", 0)) / SHOTS

    low = resolve_noise("low-noise")
    low_counts = run(qc, build_noise_model(low["channels"], low["level"]))

    noisy = resolve_noise("noisy")
    noisy_counts = run(qc, build_noise_model(noisy["channels"], noisy["level"]))

    assert success(low_counts) > success(noisy_counts)

# All four channels together: gate (u, cx) and measurements all get noise
def test_combined_channels():
    model = build_noise_model(["bit-flip", "phase-flip", "depolarizing", "readout"], "low")
    assert sorted(model.noise_instructions) == ["cx", "measure", "u"]