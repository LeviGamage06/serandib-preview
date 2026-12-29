"""Build an allowlisted static site for root or project-path GitHub Pages hosting."""
from pathlib import Path
from urllib.parse import urlsplit
from html import escape, unescape
import json
import argparse
import hashlib
import shutil
import re

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='https://levigamage06.github.io/serandib-preview/')
parser.add_argument('--invitation-base-url', default='', help='Optional verified URL of the separately hosted invitation application')
args = parser.parse_args()
base = args.base_url.rstrip('/') + '/'
parsed = urlsplit(base)
if parsed.scheme not in ('http', 'https') or not parsed.netloc or parsed.query or parsed.fragment:
    parser.error('--base-url must be an absolute http(s) URL without a query or fragment')

# Both production builds share one public origin. Keep local and test builds independent.
production = "https://www.serandibweddingplanning.web.lk/"
github_pages = parsed.hostname == "levigamage06.github.io" and parsed.path == "/serandib-preview/"
cloudflare_pages = parsed.hostname in ("serandibweddingplanning.web.lk", "www.serandibweddingplanning.web.lk", "serandib-preview.pages.dev")
if github_pages or cloudflare_pages:
    base = production

def public_url(name):
    if base == production:
        return base + ("" if name == "index.html" else name.removesuffix(".html"))
    return base + name

out = ROOT / '_site'
if out.is_symlink():
    parser.error('_site must not be a symlink')
if out.exists():
    shutil.rmtree(out)
out.mkdir(parents=True)
# Never deploy .git, tests, source management scripts, or local machine files.
for pattern in ('*.html', '*.css', '*.js', '*.jpg'):
    for path in ROOT.glob(pattern):
        shutil.copy2(path, out / path.name)

# Keep file-based local/project previews usable. On the live site, link straight
# to the same published URLs as the sitemap. Only match complete local page
# names, leaving external links, file assets, query strings and fragments alone.
page_names = {p.name for p in out.glob('*.html')}
page_literal = re.compile(r"""(?P<quote>['"`])(?:\./|/)?(?P<name>[\w-]+\.html)(?=[?#]|(?P=quote))""")

def publish_link(match):
    name = match['name']
    if name not in page_names:
        return match[0]
    return match['quote'] + public_url(name)

versioned_scripts = {'maison.js', 'consultation.js', 'editions.js', 'si.js'}
if cloudflare_pages:
    # Include URLs created at runtime by forms, packages and the venue finder.
    for script in out.glob('*.js'):
        original = script.read_text()
        published = page_literal.sub(publish_link, original)
        if published != original:
            script.write_text(published)
            versioned_scripts.add(script.name)

# Production reads only the values-only website feed, never the private master.
if base == production:
    for script in ('editions.js', 'maison.js'):
        asset_path = out / script
        content = asset_path.read_text()
        content = content.replace('1x13lRS9uviFvbHqYbvgcQex_rnBZ6vsebuLo6SKLpTg',
                                  '1zcKWfBtlvQ9iwdFA9o5vTF8k8hk3INWOq7Ugo_8T7Tk')
        content = content.replace('gid=730261&', 'gid=0&')
        content = content.replace('gid=2094481040&', 'gid=357211173&')
        content = content.replace('gid=2134105916&', 'gid=1757109721&')
        asset_path.write_text(content)

shutil.copytree(ROOT / 'assets', out / 'assets', ignore=shutil.ignore_patterns('.DS_Store'))
(out / '.nojekyll').touch()
if (ROOT / 'CNAME').is_file():
    shutil.copy2(ROOT / 'CNAME', out / 'CNAME')
public = ['index.html', 'portfolio.html', 'venues.html', 'planning.html', 'consultation.html', 'invitations.html', 'studio.html']
# Invalidate cached responsive styles on every page only when the CSS changes.
layout_version = hashlib.sha256((out / 'arrival-brand.css').read_bytes()).hexdigest()[:12]
# Use a content-addressed path even when an edge cache ignores query strings.
layout_asset = f'arrival-brand-{layout_version}.css'
shutil.copyfile(out / 'arrival-brand.css', out / layout_asset)
# Include the studio profiles in the existing two-column footer navigation.
social_links = """
<a href="https://www.facebook.com/SerandibWeddingPlanning/" target="_blank" rel="noopener noreferrer" translate="no" style="display:inline-flex;align-items:center;gap:7px;min-height:40px">
<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.56 9.88v-7H7.9V12h2.54V9.8c0-2.51 1.49-3.9 3.77-3.9 1.09 0 2.23.2 2.23.2v2.45h-1.26c-1.24 0-1.62.77-1.62 1.56V12h2.77l-.44 2.88h-2.33v7A10 10 0 0 0 22 12Z"/></svg>Facebook</a>
<a href="https://www.instagram.com/serandibweddingplanning/" target="_blank" rel="noopener noreferrer" translate="no" style="display:inline-flex;align-items:center;gap:7px;min-height:40px">
<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>Instagram</a>
"""
for path in out.glob('*.html'):
    content = path.read_text().replace('href="arrival-brand.css"', f'href="{layout_asset}"')
    if path.name == 'invitations.html' and args.invitation_base_url:
        invitation_base = args.invitation_base_url.rstrip('/') + '/'
        invite_url = urlsplit(invitation_base)
        if invite_url.scheme not in ('http', 'https') or not invite_url.netloc or invite_url.query or invite_url.fragment:
            parser.error('--invitation-base-url must be an absolute http(s) URL without query or fragment')
        # A private review may use the standalone application instead of the published collection.
        routes = {'essential': 'essential-garden.html', 'signature': 'signature-folio.html',
                  'luxury': 'luxury-nocturne.html'}
        for tier, route in routes.items():
            link = 'href="https://invitation-collection.floralbugle1024.chatgpt.site/#' + tier + '"'
            content = content.replace(link, 'href="' + escape(invitation_base + route, quote=True) + '"')
        content = re.sub(r'<p class="demo-availability">.*?</p>',
                         '<p class="demo-availability">These demos open the separately hosted invitation application.</p>',
                         content, flags=re.S)
    if path.name == 'consultation.html':
        content = content.replace('<a href="privacy.html">Privacy information</a>',
                                  '<a href="privacy.html" target="_blank" rel="noopener noreferrer">Privacy information · පෞද්ගලිකත්වය</a>')
        for field, page in [('next', 'thank-you.html'), ('url', 'consultation.html')]:
            content = re.sub(r'(data-form-' + field + r'\s+value=")[^"]*(")', lambda m: m[1] + escape(public_url(page), quote=True) + m[2], content)
    if path.name == '404.html':
        # A 404 may be served at /project/missing/deep/path. Resolve all links at the deployment root.
        content = content.replace('<head>', '<head><base href="' + escape(base, quote=True) + '">', 1)
    if path.name in public:
        url = public_url(path.name)
        # Replace the static fallback with the canonical for this build's base URL.
        content = re.sub(r'(?m)^    <link rel="canonical" href="[^"]+" />\n', '', content)
        content = content.replace('</head>', '<link rel="canonical" href="' + escape(url, quote=True) + '"><meta property="og:url" content="' + escape(url, quote=True) + '"><meta property="og:image" content="' + escape(base + 'assets/brand/serandib-social.jpg', quote=True) + '"></head>')
        content = re.sub(r'<meta property="og:site_name"[^>]*>', "", content)
        # One studio identity for search engines and link previews. Reuse page copy.
        title = re.search(r'<title>(.*?)</title>', content, re.S)
        desc = re.search(r'<meta\s+name="description"\s+content="([^"]*)"', content)
        meta = '<meta name="theme-color" content="#073044"><meta name="twitter:card" content="summary_large_image">'
        for key, value in [('title', title and title[1]), ('description', desc and desc[1]), ('type', 'website'), ('site_name', 'Serandib Wedding Planning')]:
            if value and f'property="og:{key}"' not in content:
                meta += f'<meta property="og:{key}" content="{escape(unescape(value.strip()), quote=True)}">'
        studio_id = base + '#organization'
        site_id = base + '#website'
        if path.name == 'index.html':
            def identify(match):
                org = json.loads(match[1])
                org.update({'@id': studio_id, 'url': base, 'logo': base + 'assets/brand/serandib-wordmark-navy.svg',
                            'sameAs': re.findall(r'href="(https://[^"]+)"', social_links)})
                for offer in org['hasOfferCatalog']['itemListElement']:
                    service = offer['itemOffered']
                    page, sep, query = service['url'].partition('?')
                    service['url'] = public_url(page) + sep + query
                    service['provider'] = {'@id': studio_id}
                return '<script type="application/ld+json">' + json.dumps(org) + '</script>'
            content = re.sub(r'<script type="application/ld\+json">(.*?)</script>', identify, content, count=1, flags=re.S)
        graph = [{'@type': 'WebSite', '@id': site_id, 'name': 'Serandib Wedding Planning', 'url': public_url('index.html'),
                  'publisher': {'@id': studio_id, '@type': 'Organization', 'name': 'Serandib Wedding Planning', 'url': public_url('index.html')}},
                 {'@type': 'WebPage', '@id': url + '#page', 'url': url, 'isPartOf': {'@id': site_id},
                  'name': unescape(title[1].strip()) if title else 'Serandib Wedding Planning'}]
        data = json.dumps({'@context': 'https://schema.org', '@graph': graph}).replace('<', r'\u003c')
        content = content.replace('</head>', meta + '<script type="application/ld+json">' + data + '</script></head>')
    if cloudflare_pages:
        content = page_literal.sub(publish_link, content)
    # Refresh script references whenever a generated destination changes.
    for asset in sorted(versioned_scripts):
        if f'src="{asset}' not in content:
            continue
        version = hashlib.sha256((out / asset).read_bytes()).hexdigest()[:12]
        script_url = f'{asset}?v={version}'
        # Some edge caches ignore query strings. Match the layout stylesheet's
        # strategy and keep the old paths for already-open pages.
        if cloudflare_pages and asset in {'maison.js', 'consultation.js'}:
            script_url = f'{Path(asset).stem}-{version}.js'
            if not (out / script_url).exists():
                shutil.copyfile(out / asset, out / script_url)
        content = re.sub(r'src="' + re.escape(asset) + r'(?:\?[^"]*)?"',
                         f'src="{script_url}"', content)
    content = re.sub(r'(<div class="footer-links">.*?)(</div>)',
                     lambda m: m[1] + social_links + m[2], content, count=1, flags=re.S)
    path.write_text(content)
(out / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join('<url><loc>' + escape(public_url(name)) + '</loc></url>\n' for name in public) + '</urlset>\n')
(out / 'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: ' + base + 'sitemap.xml\n')

if cloudflare_pages:
    # Cloudflare Bulk Redirects normally handles these hosts before page load.
    # Keep a browser fallback for propagation and direct deployment aliases.
    forward = (
        '<script>if(location.hostname==="serandibweddingplanning.web.lk"||'
        'location.hostname==="serandib-preview.pages.dev"||'
        'location.hostname.endsWith(".serandib-preview.pages.dev")){'
        'location.replace("https://www.serandibweddingplanning.web.lk"'
        '+location.pathname+location.search+location.hash)}</script>'
    )
    for path in out.glob("*.html"):
        path.write_text(path.read_text().replace("<head>", "<head>" + forward, 1))
elif github_pages:
    # GitHub Pages has no per-path HTTP redirects. Publish only a forwarding page
    # for each HTML route, retaining venue filters, campaign queries and fragments.
    for path in out.glob("*.html"):
        destination = public_url("index.html" if path.name == "404.html" else path.name)
        path.write_text(
            '<!doctype html><html lang="en"><head><meta charset="utf-8">'
            '<title>Serandib Wedding Planning</title>'
            '<link rel="canonical" href="' + destination + '">'
            '<script>const p=location.pathname.replace(/^\\/serandib-preview(?:\\/|$)/i,"")'
            '.replace(/(^|\\/)index\\.html$/i,"$1").replace(/\\.html$/i,"");'
            'location.replace("' + production + '"+p+location.search+location.hash);</script>'
            '<noscript><meta http-equiv="refresh" content="0;url=' + destination + '"></noscript>'
            '</head><body><a href="' + destination + '">Continue to Serandib Wedding Planning</a></body></html>'
        )

print(f'Built {len(list(out.rglob("*")))} files/directories in {out} for {base}')
