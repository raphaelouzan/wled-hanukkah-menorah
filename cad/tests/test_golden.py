"""Every part must match the meshes that were printed.

Metrics come from tests/fixtures/golden.json. Set MENORAH_GOLDEN_DIR to a folder
holding the reference STLs to also run the symmetric-difference check.
"""

import hashlib
import json
import os
from pathlib import Path

import manifold3d as m3d
import numpy as np
import pytest
import trimesh

from menorah_cad.export import (
    FONT_FILES,
    PART_NAMES,
    FontNotFoundError,
    build,
    find_font,
    mesh_problems,
)
from menorah_cad.primitives import to_trimesh

GOLDEN = json.loads((Path(__file__).parent / "fixtures" / "golden.json").read_text())
PARTS = GOLDEN["parts"]


def _font_skip(name: str) -> str | None:
    """Reason to skip a pedestal part, or None if its reference font is present."""
    if not name.startswith("pedestal_"):
        return None
    style = name.removeprefix("pedestal_")
    try:
        path = find_font(style)
    except FontNotFoundError:
        return f"{FONT_FILES[style]} not found"
    if hashlib.sha256(path.read_bytes()).hexdigest() != GOLDEN["fonts"][path.name]:
        return f"{path} is not the font the reference was built with"
    return None


@pytest.fixture(scope="module")
def meshes() -> dict[str, trimesh.Trimesh]:
    names = [n for n in PART_NAMES if not _font_skip(n)]
    return {n: to_trimesh(m) for n, m in build(names).items()}


@pytest.fixture(params=PART_NAMES)
def part(request, meshes):
    if reason := _font_skip(request.param):
        pytest.skip(reason)
    return request.param, meshes[request.param]


def test_fixture_covers_every_part():
    assert set(PARTS) == set(PART_NAMES)


def test_mesh_is_printable(part):
    name, mesh = part
    assert mesh_problems(name, mesh) == []


def test_matches_golden_metrics(part):
    name, mesh = part
    ref = PARTS[name]
    assert mesh.volume == pytest.approx(ref["volume"], abs=1e-3)
    assert mesh.area == pytest.approx(ref["area"], abs=1e-3)
    np.testing.assert_allclose(mesh.bounds, ref["bounds"], atol=1e-4)
    np.testing.assert_allclose(mesh.center_mass, ref["centroid"], atol=1e-4)


def _manifold(mesh: trimesh.Trimesh) -> m3d.Manifold:
    return m3d.Manifold(
        m3d.Mesh(
            vert_properties=np.asarray(mesh.vertices, np.float32),
            tri_verts=np.asarray(mesh.faces, np.uint32),
        )
    )


@pytest.mark.skipif(not os.environ.get("MENORAH_GOLDEN_DIR"), reason="MENORAH_GOLDEN_DIR not set")
def test_symmetric_difference_with_golden(part):
    name, mesh = part
    golden = trimesh.load_mesh(Path(os.environ["MENORAH_GOLDEN_DIR"]) / PARTS[name]["file"])
    a, b = _manifold(mesh), _manifold(golden)
    assert (a - b).volume() + (b - a).volume() < 1e-3  # mm^3
