"""Rewrite root-absolute URLs (/x) in public/ HTML and CSS to relative ones, so
the copy works both at the github.io project path and at the domain root."""
import os, re, sys
PUB = sys.argv[1]
ATTR = re.compile(r'''(\s(?:href|src|xlink:href|poster|action|content)=)(["'])(/(?!/)[^"']*)\2''')
URL = re.compile(r'''url\(\s*(['"]?)(/(?!/)[^'")]*)\1\s*\)''')
n = 0
for root, _, files in os.walk(PUB):
    for f in files:
        if not f.endswith(('.html', '.css')):
            continue
        p = os.path.join(root, f)
        rel_dir = os.path.relpath(root, PUB)
        depth = 0 if rel_dir == '.' else len(rel_dir.split(os.sep))
        up = '../' * depth or './'
        s = open(p, encoding='utf-8', errors='surrogateescape').read()
        if f.endswith('.html') and 'This is Squarespace' not in s and '_site-assets' not in root:
            continue  # only touch the copied pages and their assets
        def fix(path):
            if path == '/':
                return up
            return up + path[1:]
        t = ATTR.sub(lambda m: m.group(1) + m.group(2) + fix(m.group(3)) + m.group(2)
                     if not (m.group(1).strip().startswith('content') and not m.group(3).startswith('/_site-assets/'))
                     else m.group(0), s)
        t = URL.sub(lambda m: f'url({m.group(1)}{fix(m.group(2))}{m.group(1)})', t)
        if t != s:
            open(p, 'w', encoding='utf-8', errors='surrogateescape').write(t)
            n += 1
print('rewrote', n)
