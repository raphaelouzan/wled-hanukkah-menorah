"""Assembly fits: parts that must clear do, press fits stay in range."""

import pytest

from menorah_cad import params as P
from menorah_cad.export import FontNotFoundError, find_font, main
from menorah_cad.parts import candle_tray, flame_vessel, hatch_pla, hatch_tpu
from menorah_cad.pedestal import pedestal
from menorah_cad.shells import back_half, front_half

CLEAR = 1e-4  # mm^3; boolean noise floor


@pytest.fixture(scope="module")
def halves():
    return front_half(), back_half()


@pytest.fixture(scope="module")
def body(halves):
    (fs, fi), (bs, bi) = halves
    return fs + fi + bs + bi


def _overlap(a, b) -> float:
    return abs((a ^ b).volume())


def _socket_z(i: int) -> float:
    top = P.Z_SHAMASH_TOP if i == P.SHAMASH else P.Z_BODY_TOP
    return top - P.SOCKET_DEPTH


def test_inlays_sit_in_their_shells(halves):
    for shell, inlay in halves:
        assert _overlap(shell, inlay) < CLEAR


def test_lugs_press_fit(halves):
    (front, _), (back, _) = halves
    assert 0.25 < _overlap(front, back) < 3.0


def test_vessel_drops_in_twists_and_locks(body):
    vessel = flame_vessel()
    for i, x in enumerate(P.CANDLE_XS):
        z = _socket_z(i)
        for dz in (0.0, 2.0, 4.0, 6.0, 10.0):
            assert _overlap(body, vessel.translate([x, 0.0, z + dz])) < CLEAR
        for angle in (15, 30, 45, 60, 75, 90):
            assert _overlap(body, vessel.rotate([0, 0, angle]).translate([x, 0.0, z])) < CLEAR
    # Turned to lock, pulling up 3.5 mm runs the ears into the socket roof.
    locked = vessel.rotate([0, 0, 90]).translate([0.0, 0.0, _socket_z(P.SHAMASH) + 3.5])
    assert _overlap(body, locked) > 12.0


def test_candle_tray_clears_closed_body(body):
    assert _overlap(body, candle_tray()) < CLEAR


def test_pedestal_grips_body_and_hatches(body):
    try:
        ped = pedestal(find_font("serif"), P.LETTER_H_SERIF)
    except FontNotFoundError as e:
        pytest.skip(str(e))
    assert 0.5 < _overlap(body, ped) < 5.0
    assert 0.4 < _overlap(ped, hatch_tpu()) < 6.0
    assert 0.2 < _overlap(ped, hatch_pla()) < 3.0


def test_cli_writes_checked_stl(tmp_path):
    assert main(["--out", str(tmp_path), "--part", "flame_vessel"]) == 0
    assert (tmp_path / "flame_vessel.stl").stat().st_size > 0


def test_missing_font_is_reported(tmp_path, monkeypatch, capsys):
    monkeypatch.delenv("MENORAH_FONT_DIR", raising=False)
    monkeypatch.setattr("menorah_cad.export.SYSTEM_FONT_DIR", tmp_path)
    assert main(["--out", str(tmp_path), "--part", "pedestal_serif"]) == 2
    assert "NotoSerifHebrew-Bold.ttf not found" in capsys.readouterr().err
