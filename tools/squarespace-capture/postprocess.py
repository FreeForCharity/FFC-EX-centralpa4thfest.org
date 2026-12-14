"""Post-process the Squarespace snapshot in public/.

1. Swap Adobe Fonts (Typekit) faces, which are licensed to Squarespace and may
   not be self-hosted, for free OFL look-alikes that are self-hosted.
2. Localize the remaining url() references to Squarespace hosts.
3. Delete captured asset files nothing references.
"""
import hashlib, os, re, sys, urllib.request

PUB = sys.argv[1]
ASSETS = os.path.join(PUB, '_site-assets')
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'
SUBS = {
    # typekit family -> {style: url}
    'proxima-nova': ('Figtree', {
        'normal': 'https://fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm4S9DQ.woff2',
        'italic': 'https://fonts.gstatic.com/s/figtree/v9/_Xmu-HUzqDCFdgfMm4GND65o.woff2'}),
    'adelle-sans': ('Source Sans 3', {
        'normal': 'https://fonts.gstatic.com/s/sourcesans3/v20/nwpStKy2OAdR1K-IwhWudF-R3w8aZQ.woff2',
        'italic': 'https://fonts.gstatic.com/s/sourcesans3/v20/nwpMtKy2OAdR1K-IwhWudF-R3woqZ-LY.woff2'}),
}
cache = {}


def fetch(url, sub='fonts'):
    if url in cache:
        return cache[url]
    name = re.sub(r'[^A-Za-z0-9._-]', '_', url.split('?')[0].rstrip('/').split('/')[-1])[-50:] or 'file'
    h = hashlib.sha1(url.encode()).hexdigest()[:10]
    stem, ext = os.path.splitext(name)
    local = f'/_site-assets/{sub}/{stem}-{h}{ext}'
    path = PUB + local
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        try:
            data = urllib.request.urlopen(req, timeout=60).read()
        except Exception as e:  # noqa: BLE001
            print('FAIL', url, e)
            cache[url] = None
            return None
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, 'wb').write(data)
    cache[url] = local
    return local


def swap_typekit(css):
    def face(m):
        block = m.group(0)
        fam = re.search(r'font-family:\s*"?([a-z-]+)', block)
        if not fam or fam.group(1) not in SUBS:
            return block
        style = 'italic' if re.search(r'font-style:\s*italic', block) else 'normal'
        local = fetch(SUBS[fam.group(1)][1][style])
        return re.sub(r'src:[^;}]*', f'src:url({local}) format("woff2")', block)
    return re.sub(r'@font-face\s*\{[^}]*\}', face, css)


SQS = r'https?://[a-z0-9.-]*(?:squarespace\.com|squarespace-cdn\.com|sqspcdn\.com)'


def localize_urls(text):
    def rep(m):
        q, url = m.group(1), m.group(2)
        local = fetch(url.replace('&amp;', '&'), 'misc')
        return f'url({q}{local}{q})' if local else m.group(0)
    return re.sub(r"url\(\s*(['\"]?)(" + SQS + r"[^'\")\s]*)\1\s*\)", rep, text)


texts = []
for root, _, files in os.walk(PUB):
    for f in files:
        if f.endswith(('.html', '.css')):
            texts.append(os.path.join(root, f))
for p in texts:
    s = open(p, encoding='utf-8', errors='surrogateescape').read()
    t = localize_urls(swap_typekit(s))
    # Typekit's tracking pixel and kit loader.
    t = re.sub(r'<link[^>]+(?:use|p)\.typekit\.net[^>]*>', '', t)
    if t != s:
        open(p, 'w', encoding='utf-8', errors='surrogateescape').write(t)

# Drop captured files that nothing references (YouTube player parts, Typekit).
blob = ''.join(open(p, encoding='utf-8', errors='ignore').read() for p in texts)
removed = 0
for root, _, files in os.walk(ASSETS):
    for f in files:
        rel = '/' + os.path.relpath(os.path.join(root, f), PUB)
        if rel not in blob:
            os.remove(os.path.join(root, f))
            removed += 1
for root, dirs, files in os.walk(ASSETS, topdown=False):
    if not os.listdir(root):
        os.rmdir(root)
left = sorted(set(re.findall(r'https?://[a-z0-9.-]*(?:squarespace|sqspcdn|typekit)[a-z.-]*', blob)))
print('removed', removed, 'remaining hosts in text', left)
