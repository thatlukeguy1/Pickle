"""Pickle usually looks happy, but the tests describe a robot with a plain face. Use one here."""

import pytest

from robot_friend import personality


@pytest.fixture(autouse=True)
def plain_face(monkeypatch):
    monkeypatch.setitem(personality.DEFAULT_CHARACTER, "face", "speaking")
