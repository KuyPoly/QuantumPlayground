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

# Which channels (each with its own level) each UI profile uses
DEVICES = {
    "ideal": [],
    "low-noise": [{"type": "depolarizing", "level": "low"}, {"type": "readout", "level": "low"}],
    "noisy": [{"type": "depolarizing", "level": "high"}, {"type": "readout", "level": "high"}],
}

# Make the Qiskit noise model the simulator runs with (None = no noise)
def build_noise_model(channels: list[dict]) -> NoiseModel | None:
    """Build an Aer NoiseModel; each channel is {"type", "level"}.
    No channels (Ideal) returns None = run without noise."""
    if not channels:
        return None

    model = NoiseModel()
    for ch in channels:
        rates = LEVELS[ch["level"]]  # this channel's own rates
        kind = ch["type"]

        if kind == "depolarizing":
            # 1-qubit gates
            err1 = depolarizing_error(rates["p1"], 1)
            model.add_all_qubit_quantum_error(err1, ["u"])

            # 2-qubit gates
            err2 = depolarizing_error(rates["p2"], 2)
            model.add_all_qubit_quantum_error(err2, ["cx"])

        if kind == "bit-flip":
            p1, p2 = rates["p1"], rates["p2"]
            flip1 = pauli_error([("X", p1), ("I", 1 - p1)])
            model.add_all_qubit_quantum_error(flip1, ["u"])
            flip2 = pauli_error([("X", p2), ("I", 1 - p2)])
            model.add_all_qubit_quantum_error(flip2.tensor(flip2), ["cx"])

        if kind == "phase-flip":
            p1, p2 = rates["p1"], rates["p2"]
            flip1 = pauli_error([("Z", p1), ("I", 1 - p1)])
            model.add_all_qubit_quantum_error(flip1, ["u"])
            flip2 = pauli_error([("Z", p2), ("I", 1 - p2)])
            model.add_all_qubit_quantum_error(flip2.tensor(flip2), ["cx"])

        if kind == "readout":
            # Measurements
            p = rates["readout"]
            err_ro = ReadoutError([[1 - p, p], [p, 1 - p]])
            model.add_all_qubit_readout_error(err_ro)

    return model

# Turn the profile the user picked into a noise config (sent back to the UI)
def resolve_noise(profile: str, channels: list[dict] | None = None) -> dict:
    """Turn a UI profile into the noise config that was used.
    For "custom", the caller passes the channels."""
    chosen = (channels or []) if profile == "custom" else DEVICES[profile]

    return {
        "profile": profile,
        "channels": [{**ch, "rates": LEVELS[ch["level"]]} for ch in chosen],
    }

