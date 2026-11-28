"""GET /api/noise: success probability by error rate."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.engine.noise_sweep import NoiseSweep, get_noise_sweep
from app.schemas import GameName, NoiseChannelType

router = APIRouter(prefix="/noise", tags=["noise"])


@router.get("")
def run_noise_sweep(
    alg: GameName,
    n: Annotated[int, Query(ge=7, le=8)],
    channel: NoiseChannelType,
) -> NoiseSweep:
    """Return the ideal baseline, transpiled gate count and 13 simulated success rates."""
    return get_noise_sweep(alg.value, n, channel.value)
