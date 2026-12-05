#!/usr/bin/env python3
"""Compatibility entry point; npm run build is the canonical site build."""
import pathlib
import shutil
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parent
node = shutil.which("node")
if not node:
    sys.exit("Node.js is required. Install Node.js, run npm ci, then npm run build.")
sys.exit(subprocess.call([node, str(root / "scripts" / "build.mjs")], cwd=root))
