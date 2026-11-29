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
        add_noise_channel(model, ch["type"], **LEVELS[ch["level"]])

    return model


def readout_error(rate: float) -> ReadoutError:
    return ReadoutError([[1 - rate, rate], [rate, 1 - rate]])


def add_noise_channel(
    model: NoiseModel, kind: str, *, p1: float, p2: float, readout: float
) -> None:
    """Attach one channel at the specified one-qubit, two-qubit and readout rates."""
    if kind == "readout":
        model.add_all_qubit_readout_error(readout_error(readout))
        return

    if kind == "depolarizing":
        error1 = depolarizing_error(p1, 1)
        error2 = depolarizing_error(p2, 2)
    else:
        pauli = {"bit-flip": "X", "phase-flip": "Z"}[kind]
        error1 = pauli_error([(pauli, p1), ("I", 1 - p1)])
        flip = pauli_error([(pauli, p2), ("I", 1 - p2)])
        error2 = flip.tensor(flip)

    model.add_all_qubit_quantum_error(error1, ["u"])
    model.add_all_qubit_quantum_error(error2, ["cx"])

# Turn the profile the user picked into a noise config (sent back to the UI)
def resolve_noise(profile: str, channels: list[dict] | None = None) -> dict:
    """Turn a UI profile into the noise config that was used.
    For "custom", the caller passes the channels."""
    chosen = (channels or []) if profile == "custom" else DEVICES[profile]

    return {
        "profile": profile,
        "channels": [{**ch, "rates": LEVELS[ch["level"]]} for ch in chosen],
    }

