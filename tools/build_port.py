"""Compatibility entry point for the shared harbor and vehicle exporter."""
from pathlib import Path
import runpy, sys
sys.argv = [sys.argv[0], '--', 'export']
runpy.run_path(str(Path(__file__).resolve().parent / 'quay' / 'build.py'))
