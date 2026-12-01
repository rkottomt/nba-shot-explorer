"""Run the frontend's pure-JS tests (tests/js/*.test.mjs) with Node's built-in runner.

Skipped if Node isn't installed. GitHub's ubuntu runners include Node, so CI runs them.
"""
import shutil
import subprocess
from pathlib import Path

import pytest

JS_TESTS = sorted(str(p) for p in (Path(__file__).parent / "js").glob("*.test.mjs"))


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_js_unit_tests():
    result = subprocess.run(["node", "--test", *JS_TESTS], capture_output=True, text=True, timeout=120)
    assert result.returncode == 0, result.stdout + result.stderr
