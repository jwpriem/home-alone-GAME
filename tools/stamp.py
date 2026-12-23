#!/usr/bin/env python3
"""Stamp every local module URL with a version (?v=...), so browsers and the
CDN fetch the new files right after a deploy instead of a cached old copy.
Run before committing: python3 tools/stamp.py"""
import pathlib, re, time

root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M%S')
pat = re.compile(r"""((?:from |import\(|href=|src=)['"](?:\./|\.\./)(?!vendor/)[^'"?]+\.(?:js|css))(?:\?v=\w+)?(['"])""")
for f in [root / 'index.html', root / 'admin.html', *sorted((root / 'src').glob('*.js'))]:
    s = f.read_text()
    t = pat.sub(lambda m: f'{m.group(1)}?v={v}{m.group(2)}', s)
    if t != s:
        f.write_text(t)
print('version', v)
