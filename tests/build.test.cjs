const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const source = path.resolve(__dirname, '..');
function fixture(run) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'serandib-build-'));
  try {
    fs.cpSync(source, tmp, { recursive: true, filter: p => !p.split(path.sep).some(s => ['_site', '.git', '__pycache__'].includes(s)) });
    return run(tmp);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
}
function build(tmp, extra = []) {
  return spawnSync('python3', ['scripts/build.py', '--base-url', 'https://example.test/celebrate/', ...extra], {cwd: tmp, encoding: 'utf8'});
}
test('project-path production build retains safe previews and correct form callbacks', () => fixture(tmp => {
  const result = build(tmp); assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(path.join(tmp, '_site/consultation.html'), 'utf8');
  assert.match(html, /value="https:\/\/example.test\/celebrate\/thank-you.html"/);
  const invitations = fs.readFileSync(path.join(tmp, '_site/invitations.html'), 'utf8');
  for (const tier of ['essential','signature','luxury']) {
    assert.ok(invitations.includes('href="#'+tier+'-preview"'));
    const card=invitations.split('id="'+tier+'-preview"')[1].split('</article>')[0];
    const demo='#'+tier+'-demo';
    const links=Array.from(card.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g),m=>m[1]);
    assert.deepEqual(links,[demo,demo,'consultation.html?service='+tier[0].toUpperCase()+tier.slice(1)+'%20digital%20invitation']);
    assert.doesNotMatch(card,/target=|in a new tab/);
    const section=invitations.split('id="'+tier+'-demo"')[1].split('</article>')[0];
    assert.equal(section.split('href="'+demo+'"').length-1,2);
    assert.doesNotMatch(section,/target=|https?:|<iframe/);
    for (const i of [0,1,2]) {
      const file='assets/collection/'+tier+'-'+i+'.webp';
      assert.ok(card.includes('src="'+file+'"'));
      assert.ok(section.includes('src="'+file+'"'));
      assert.ok(fs.statSync(path.join(tmp,'_site',file)).size>0);
    }
  }
  assert.match(invitations,/src="si\.js\?v=[a-f0-9]{12}"/);
  assert.ok(invitations.includes('src="assets/collection/custom.webp"'));
  assert.ok(!invitations.includes('assets/invitation-tours/'));
  assert.doesNotMatch(invitations,/127\.0\.0\.1|chatgpt\.site|premium-digital-wedding-invitations/);
  assert.match(invitations, /<h2 id="sample-title">A closer look\.<\/h2>/);
  assert.ok(invitations.includes('Actual demonstration screens. All couples and wedding details in these invitation samples are fictional.'));
  assert.ok(fs.readFileSync(path.join(tmp, '_site/404.html'),'utf8').includes('<base href="https://example.test/celebrate/">'));
  assert.ok(!fs.existsSync(path.join(tmp,'_site/tests')) && !fs.existsSync(path.join(tmp,'_site/.github')));
}));
test('invitations ship with a local viewer and cannot be redirected to another host', () => fixture(tmp => {
  const result = build(tmp);
  assert.equal(result.status,0,result.stderr);
  const read = file => fs.readFileSync(path.join(tmp,'_site',file),'utf8');
  const html = read('invitations.html');
  assert.match(html,/src="invitation-viewer\.js\?v=local-1"/);
  assert.match(html,/href="invitation-viewer\.css\?v=local-1"/);
  const viewer = read('invitation-viewer.js');
  assert.match(viewer,/modal\.showModal\(\)/);
  assert.doesNotMatch(viewer + read('invitation-viewer.css'),
    /https?:|<iframe|window\.open|\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
  const override = build(tmp, ['--invitation-base-url','https://invites.example.test']);
  assert.equal(override.status,0,override.stderr);
  assert.equal(read('invitations.html'),html,'Legacy settings must never change the invitation page');
}));

test('source, custom hosts and Pages share one canonical per sitemap page', () => fixture(tmp => {
  const production = 'https://www.serandibweddingplanning.web.lk/';
  const preview = 'https://example.test/celebrate/';
  const pages = ['index', 'portfolio', 'venues', 'planning', 'consultation', 'invitations', 'studio'];
  function check(dir, base) {
    const xml = fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8');
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    assert.equal(urls.length, pages.length);
    for (const page of pages) {
      const html = fs.readFileSync(path.join(dir, page + '.html'), 'utf8');
      const expected = base + (base === preview ? page + '.html' : page === 'index' ? '' : page);
      assert.ok(urls.includes(expected), expected);
      const links = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi) || [];
      assert.equal(links.length, 1, page);
      assert.ok(links[0].includes('href="' + expected + '"'), page);
    }
  }
  check(tmp, production);
  for (const base of [preview, production, 'https://levigamage06.github.io/serandib-preview/']) {
    const result = build(tmp, ['--base-url', base]);
    assert.equal(result.status, 0, result.stderr);
    const read = name => fs.readFileSync(path.join(tmp, '_site', name), 'utf8');
    const policy = read('privacy.html');
    if (new URL(base).hostname === 'levigamage06.github.io') {
      assert.ok(policy.includes(production + 'privacy'));
    } else {
      const href = base === preview ? 'privacy.html' : production + 'privacy';
      for (const page of ['index.html','consultation.html','maison.js'])
        assert.ok(read(page).includes('href="' + href + '"'), page);
      assert.ok(read('consultation.html').includes('Privacy information · පෞද්ගලිකත්වය'));
      for (const term of ['Golden Pass','WhatsApp','service providers','request deletion',
                          'id="sinhala" lang="si"','සේවා සපයන්නන්','නිවැරදි කිරීමට','mailto:serandib.enquiries@gmail.com'])
        assert.ok(policy.includes(term), term);
      assert.doesNotMatch(policy, /cloudflare|github pages|google (forms|sheets)|formsubmit|spreadsheet|session cookie|private database|daily identifier|දත්ත ගබඩාව|පෞද්ගලික ලේඛන/i);
      assert.doesNotMatch(policy, /does not use an analytics|automatically records everything/);
    }
    check(path.join(tmp, '_site'), base === preview ? preview : production);
  }
}));

test('the published homepage connects the same studio to its contacts and social profiles', () => fixture(tmp => {
  const origin = 'https://www.serandibweddingplanning.web.lk/';
  const result = build(tmp, ['--base-url', origin]);
  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(path.join(tmp, '_site/index.html'), 'utf8');
  const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  const studios = data.filter(item => item['@type'] === 'Organization');
  assert.equal(studios.length, 1);
  const org = studios[0];
  assert.equal(org.url, origin);
  assert.equal(org.name, 'Serandib Wedding Planning');
  assert.equal(org.telephone, '+94707675485');
  assert.equal(org.email, 'serandib.enquiries@gmail.com');
  assert.equal(org.location.name, 'Rambukkana, Sri Lanka');
  assert.equal(org['@id'], origin + '#organization');
  const site = data.flatMap(item => item['@graph'] || []).find(item => item['@type'] === 'WebSite');
  assert.equal(site.publisher['@id'], org['@id']);
  assert.deepEqual(new Set(org.sameAs), new Set([
    'https://www.facebook.com/SerandibWeddingPlanning/',
    'https://www.instagram.com/serandibweddingplanning/'
  ]));
  const contacts = html.match(/<details id="official-profiles">([\s\S]*?)<\/details>/)[1];
  for (const target of [...org.sameAs, 'tel:' + org.telephone, 'mailto:' + org.email]) {
    assert.ok(contacts.includes('href="' + target + '"'), target);
  }
  assert.ok(org.logo.startsWith(origin + 'assets/brand/'));
  const svg = fs.readFileSync(path.join(tmp, '_site', org.logo.slice(origin.length)), 'utf8');
  for (const dim of ['width', 'height']) {
    const match = svg.match(new RegExp('<svg[^>]* ' + dim + '="([0-9]+)"'));
    assert.ok(match && Number(match[1]) >= 112, dim);
  }
}));

test('production links and generated forms use final page URLs without changing previews or external links', () => fixture(tmp => {
  const origin = 'https://www.serandibweddingplanning.web.lk/';
  const result = build(tmp, ['--base-url', origin]);
  assert.equal(result.status, 0, result.stderr);
  const dir = path.join(tmp, '_site');
  const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
  const files = fs.readdirSync(dir);
  const routes = new Set(files.filter(f => f.endsWith('.html'))
    .map(f => f === 'index.html' ? '/' : '/' + f.slice(0, -5)));
  routes.add('/GoldenPass');
  for (const file of files.filter(f => /\.(?:html|js)$/.test(f))) {
    const source = read(file);
    // Cover string literals in scripts and template-generated links as well as anchor and form attributes.
    assert.doesNotMatch(source, /['"`](?:https:\/\/www\.serandibweddingplanning\.web\.lk\/|\.?\/)?[\w-]+\.html(?=[?#'"`])/, file);
    if (!file.endsWith('.html')) continue;
    for (const [, ref] of source.matchAll(/<(?:a|form)\b[^>]*?\s(?:href|action)=["']([^"']+)["']/gi)) {
      const url = new URL(ref, origin);
      if (url.origin === new URL(origin).origin && !url.pathname.startsWith('/assets/')) assert.ok(routes.has(url.pathname), file + ' → ' + ref);
    }
  }
  assert.ok(read('index.html').includes('action="' + origin + 'venues"'));
  assert.ok(read('invitations.html').includes('href="' + origin + 'consultation?service=Signature%20digital%20invitation"'));
  assert.ok(read('invitations.html').includes('href="#signature-demo"'));
  assert.ok(read('consultation.js').includes(origin + 'thank-you'));
  assert.ok(read('platform.js').includes(origin + 'shortlist'));
  assert.ok(read('venue-finder.js').includes(origin + 'venue?id='));
  assert.ok(read('shortlist.js').includes(origin + 'venues?'));
  assert.equal(read('venue-data.js'), fs.readFileSync(path.join(tmp, 'venue-data.js'), 'utf8'));
  assert.ok(read('maison.js').includes(origin + 'GoldenPass?enquiry=1'));
}));

test('Golden Pass aliases go directly to the canonical route and leave APIs and POSTs untouched', async () => {
  const {onRequest} = await import('../functions/GoldenPass.js');
  const legacy = (await import('../functions/founding-100.js')).onRequest;
  const origin = 'https://www.serandibweddingplanning.web.lk';
  const send = (pathname, method='GET') => {
    const handler = pathname.startsWith('/founding-100') ? legacy : onRequest;
    return handler({request: new Request(origin + pathname, {method}), env: {FOUNDING_DB: {}}});
  };
  for (const alias of ['/founding-100', '/founding-100/', '/GoldenPass/']) {
    for (const query of ['', '?enquiry=1&via=whatsapp', '?from=ig&utm_content=a%26b']) {
      for (const method of ['GET','HEAD']) {
        const response = await send(alias + query, method);
        assert.equal(response.status, 308);
        assert.equal(response.headers.get('location'), origin + '/GoldenPass' + query);
      }
    }
    assert.equal((await send(alias + '?api=art')).headers.get('content-type'), 'image/webp');
    assert.equal((await send(alias + '?api=login', 'POST')).status, 403);
    assert.equal((await send(alias + '?api=enquire', 'POST')).status, 403);
  }
  assert.equal((await send('/GoldenPass')).status, 200);
  assert.equal((await send('/GoldenPass?enquiry=1&via=whatsapp')).status, 200);
  const studio = await send('/GoldenPass?studio');
  assert.equal(studio.status, 308);
  assert.equal(studio.headers.get('location'), origin + '/GoldenPassStudio');
});
