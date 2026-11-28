"""Noise presets."""

from qiskit_aer.noise import NoiseModel, ReadoutError, depolarizing_error, pauli_error

# Error rates per operation type (0.001 = 0.1%):
# p1 = chance of an error on each 1-qubit gate
# p2 = chance of an error on each 2-qubit gate
# readout = chance a measurement reads the wrong bit
LEVELS = {
    "low": {"p1": 0.001, "p2": 0.01,"readout": 0.01},
    "high": {"p1": 0.01, "p2": 0.05,"readout": 0.05},
}

# Which channels and level each UI profile uses
DEVICES = {
    "ideal": {"channels": [], "level": "low"},
    "low-noise": {"channels": ["depolarizing", "readout"], "level": "low"},
    "noisy": {"channels": ["depolarizing", "readout"], "level": "high"}
}

# Make the Qiskit noise model the simulator runs with (None = no noise)
def build_noise_model(channels: list[str], level: str) -> NoiseModel | None:
    """Build an Aer NoiseModel with the chosen channels at "low" or "high" level.
    No channels (Ideal) returns None = run without noise."""
    if not channels:
        return None

    rates = LEVELS[level]
    model = NoiseModel()

    if "depolarizing" in channels:
        # 1-qubit gates
        err1 = depolarizing_error(rates["p1"], 1)
        model.add_all_qubit_quantum_error(err1, ["u"])

        # 2-qubit gates
        err2 = depolarizing_error(rates["p2"], 2)
        model.add_all_qubit_quantum_error(err2, ["cx"])

    if "bit-flip" in channels:
        p1, p2 = rates["p1"], rates["p2"]
        flip1 = pauli_error([("X", p1), ("I", 1 - p1)])
        model.add_all_qubit_quantum_error(flip1, ["u"])
        flip2 = pauli_error([("X", p2), ("I", 1 - p2)])
        model.add_all_qubit_quantum_error(flip2.tensor(flip2), ["cx"])

    if "phase-flip" in channels:
        p1, p2 = rates["p1"], rates["p2"]
        flip1 = pauli_error([("Z", p1), ("I", 1 - p1)])
        model.add_all_qubit_quantum_error(flip1, ["u"])
        flip2 = pauli_error([("Z", p2), ("I", 1 - p2)])
        model.add_all_qubit_quantum_error(flip2.tensor(flip2), ["cx"])

    if "readout" in channels:
        # Measurements
        p = rates["readout"]
        err_ro = ReadoutError([[1 - p, p], [p, 1 - p]])
        model.add_all_qubit_readout_error(err_ro)

    return model

# Turn the profile the user picked into a noise config (sent back to the UI)
def resolve_noise(profile: str, channels: list[str] | None = None, level: str = "low") -> dict:
    """Turn a UI profile into the noise config was used.
    For "custom", the caller passes channels and level."""
    if profile == "custom":
        chosen = channels or []
    else:
        device = DEVICES[profile]
        chosen = device["channels"]
        level = device["level"]

    return {
        "profile": profile,
        "channels": chosen,
        "level": level,
        "rates": LEVELS[level] if chosen else {"p1": 0.0, "p2": 0.0, "readout": 0.0},
    }

