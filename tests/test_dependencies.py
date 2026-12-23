"""Bug 6: declared dependency minimums must support the APIs the code uses."""

import re
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# FastAPI.frontend(path, directory=..., fallback=...) first appears in 0.138.0
# (checked against the released wheels of 0.137.2 and 0.138.0).
FASTAPI_FRONTEND_MINIMUM = (0, 138, 0)


def _minimum(spec: str) -> tuple[int, ...]:
    match = re.search(r">=\s*([0-9.]+)", spec)
    assert match, f"no minimum version in {spec!r}"
    return tuple(int(part) for part in match.group(1).split("."))


def _fastapi_spec(lines) -> str:
    return next(line for line in lines if re.match(r"\s*fastapi\b", line, re.I))


def test_requirements_txt_fastapi_minimum_supports_app_frontend() -> None:
    lines = (ROOT / "requirements.txt").read_text(encoding="utf-8").splitlines()
    assert _minimum(_fastapi_spec(lines)) >= FASTAPI_FRONTEND_MINIMUM


def test_pyproject_fastapi_minimum_supports_app_frontend() -> None:
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["project"]
    assert _minimum(_fastapi_spec(project["dependencies"])) >= FASTAPI_FRONTEND_MINIMUM


def test_main_still_uses_app_frontend() -> None:
    # If main.py stops using frontend(), this minimum can be revisited.
    assert "app.frontend(" in (ROOT / "app" / "main.py").read_text(encoding="utf-8")
