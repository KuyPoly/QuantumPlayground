import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.engine.games import grover
from app.engine.games.base import GameModule

assert isinstance(grover, GameModule)

print("Grover module contract passed!")