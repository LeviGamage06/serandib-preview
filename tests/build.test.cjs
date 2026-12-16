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
  for (const tier of ['essential','signature','luxury']) assert.ok(invitations.includes(`href="#${tier}-preview"`));
  assert.ok(!invitations.includes('127.0.0.1') && !invitations.includes('preview.chatgpt.site'));
  assert.ok(fs.readFileSync(path.join(tmp, '_site/404.html'),'utf8').includes('<base href="https://example.test/celebrate/">'));
  assert.ok(!fs.existsSync(path.join(tmp,'_site/tests')) && !fs.existsSync(path.join(tmp,'_site/.github')));
}));
test('explicit invitation host is inserted after HTML formatting; malformed hosts fail', () => fixture(tmp => {
  let result = build(tmp, ['--invitation-base-url', 'https://invites.example.test/weddings']); assert.equal(result.status,0,result.stderr);
  const html=fs.readFileSync(path.join(tmp,'_site/invitations.html'),'utf8');
  for(const route of ['essential-garden.html','signature-folio.html','luxury-nocturne.html']) assert.ok(html.includes(`href="https://invites.example.test/weddings/${route}"`));
  assert.match(html, /separately hosted invitation application/);
  result=build(tmp,['--invitation-base-url','javascript:alert(1)']); assert.notEqual(result.status,0);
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
    assert.ok(!fs.existsSync(path.join(tmp, '_site', 'privacy.html')));
    check(path.join(tmp, '_site'), base === preview ? preview : production);
  }
}));
