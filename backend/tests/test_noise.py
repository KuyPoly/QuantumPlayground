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

# One channel in the new format, e.g. ch("bit-flip", "high")
def ch(kind, level):
    return {"type": kind, "level": level}

# Ideal = no noise model, and the config has no channels
def test_ideal_has_no_noise():
    assert build_noise_model([]) is None
    assert resolve_noise("ideal")["channels"] == []


# Bit flip: X makes the qubit 1, so ideally we always read "1"; with bit flip some "0"s appear
def test_bit_flip_flips_bits():
    qc = QuantumCircuit(1)
    qc.x(0)
    qc.measure_all()

    counts = run(qc, build_noise_model([ch("bit-flip", "high")]))
    assert counts.get("0", 0) > 0

def test_phase_flip_breaks_interference():
    qc = QuantumCircuit(1)
    qc.x(0)
    qc.measure_all()

    counts = run(qc, build_noise_model([ch("phase-flip", "high")]))
    assert counts == {"1":SHOTS}

    qc = QuantumCircuit(1)
    qc.h(0)
    qc.h(0)
    qc.measure_all()

    counts = run(qc, build_noise_model([ch("phase-flip", "high")]))
    assert counts.get("1", 0) > 0

# Readout: only measurement get noise, but the reading can still be wrong
def test_readout_only_touches_measurement():
    model = build_noise_model([ch("readout", "high")])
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
    low_counts = run(qc, build_noise_model(low["channels"]))

    noisy = resolve_noise("noisy")
    noisy_counts = run(qc, build_noise_model(noisy["channels"]))

    assert success(low_counts) > success(noisy_counts)

# All four channels together: gate (u, cx) and measurements all get noise
def test_combined_channels():
    channels = [ch("bit-flip", "low"), ch("phase-flip", "low"), ch("depolarizing", "low"), ch("readout", "low")]
    model = build_noise_model(channels)
    assert sorted(model.noise_instructions) == ["cx", "measure", "u"]

# Custom: each channel keeps its own level (bit flip high, readout low)
def test_custom_level_per_channel():
    config = resolve_noise("custom", [ch("bit-flip", "high"), ch("readout", "low")])
    bit_flip, readout = config["channels"]
    assert bit_flip["rates"]["p1"] == 0.01        # high
    assert readout["rates"]["readout"] == 0.01    # low

    # A real 1 read with only low readout noise: wrong less often than with high readout noise
    qc = QuantumCircuit(1)
    qc.x(0)
    qc.measure_all()
    low_wrong = run(qc, build_noise_model([ch("readout", "low")])).get("0", 0)
    high_wrong = run(qc, build_noise_model([ch("readout", "high")])).get("0", 0)
    assert low_wrong < high_wrong

# IBM Brisbane: rates come from real calibration data, between our low and high levels
def test_ibm_rates_are_real_numbers():
    config = resolve_noise("ibm-brisbane")
    rates = config["channels"][0]["rates"]

    assert [c["type"] for c in config["channels"]] == ["depolarizing", "readout"]
    assert 0 < rates["p1"] < rates["p2"] < 0.05
    assert 0 < rates["readout"] < 0.05

# IBM Profile throught the api : accepted , and noise lowers BV's success rates
def test_ibm_profile_through_api():
    from fastapi.testclient import TestClient
    from app.main import app

    body = {
        "n_qubits": 7,
        "secret": "1011001",
        "ops": ["h_all", "oracle", "h_all", "measure"],
        "noise": {"profile": "ibm-brisbane", "channels": []},
        "seed": 1,
    }

    data = TestClient(app).post("/api/bv", json=body).json()

    assert data["noise"]["profile"] == "ibm-brisbane"
    assert 0.5 < data ["success_rate"] ["noisy"] < data["success_rate"]["ideal"]