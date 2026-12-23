"""Refresh the pixel M4 from the shared LMGT3 body without deforming its panels."""
from pathlib import Path
import subprocess

if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    subprocess.run(['node', 'scripts/build-m4-lmgt3.mjs', '--only', 'm4pixel'],
                   cwd=root, check=True)
