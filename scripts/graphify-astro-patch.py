#!/usr/bin/env python3
"""Local Astro masking fix for the installed Graphify (see docs/graphify/README.md).

Graphify >= 0.9.73 blanks the Astro template and parses only the frontmatter
and client-side script bodies, but its script-tag regex also matches a
self-closing external script tag (src attribute, ``/>``) through the NEXT
closing script tag. Every line of markup in between is then kept as a fake
script body and fails TS parsing (e.g. apps/marketing/src/pages/index.astro).
This patch makes ``_astro_mask_non_script`` skip self-closing script tags and
rescan from inside them, so following real script blocks are still found.

Idempotent: exits 0 unchanged when the marker of an already-applied (or
upstream) fix is present. Fails loudly when neither the marker nor the
expected anchor is found, so a future Graphify bump cannot silently lose
Astro coverage. Remove this patch once upstream skips self-closing script
tags in ``_astro_mask_non_script``.

Run with the Graphify venv python:
  .graphify/.venv/bin/python scripts/graphify-astro-patch.py [--cache-dir DIR]
The cache dir (``<GRAPHIFY_OUT>/cache/ast``) is cleared after a real patch,
because the AST cache is namespaced by package version only and would
otherwise replay pre-patch results (including stale ``parse_errors``).
"""

import argparse
import importlib.util
import shutil
import sys
from pathlib import Path

MARKER = "Self-closing <script"

ANCHOR = '''    for m in _ASTRO_SCRIPT_RE.finditer(src, fm.end() if fm else 0):
        if not _ASTRO_NON_JS_TYPE_RE.search(m.group(1)):
            keep.append((m.start(2), m.end(2)))'''

REPLACEMENT = '''    _pos = fm.end() if fm else 0
    while True:
        m = _ASTRO_SCRIPT_RE.search(src, _pos)
        if m is None:
            break
        if m.group(1).rstrip().endswith("/"):
            # Self-closing <script ... /> (external src): the tag regex matched
            # through the NEXT </script>, swallowing markup in between as a
            # fake script body. Rescan from inside this tag instead.
            _pos = m.start() + 1
            continue
        if not _ASTRO_NON_JS_TYPE_RE.search(m.group(1)):
            keep.append((m.start(2), m.end(2)))
        _pos = m.end()'''


def clear_ast_cache(cache_dir: Path) -> int:
    if not cache_dir.is_dir():
        return 0
    removed = 0
    for entry in cache_dir.iterdir():
        if entry.is_dir():
            shutil.rmtree(entry)
        else:
            entry.unlink()
        removed += 1
    return removed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=None,
        help="AST cache dir to clear after patching (default: no cache clearing)",
    )
    args = parser.parse_args()

    spec = importlib.util.find_spec("graphify.extract")
    if spec is None or spec.origin is None:
        print(
            "graphify astro patch: graphify.extract not found — run with the "
            ".graphify/.venv python after installing graphifyy",
            file=sys.stderr,
        )
        return 1

    path = Path(spec.origin)
    src = path.read_text(encoding="utf-8")

    if MARKER in src:
        print(f"graphify astro patch: already applied ({path})")
        return 0

    if src.count(ANCHOR) != 1:
        print(
            f"graphify astro patch: expected anchor not found in {path} "
            f"(count={src.count(ANCHOR)}). Upstream _astro_mask_non_script "
            "changed: update or drop this patch — see docs/graphify/README.md",
            file=sys.stderr,
        )
        return 1

    path.write_text(src.replace(ANCHOR, REPLACEMENT), encoding="utf-8")
    print(f"graphify astro patch: applied ({path})")

    if args.cache_dir is not None:
        removed = clear_ast_cache(args.cache_dir)
        if removed:
            print(f"graphify astro patch: cleared {removed} AST cache entrie(s) under {args.cache_dir}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
