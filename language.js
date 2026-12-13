// Keep the original copy on each node. Never replace controls or rewrite form values.
(() => {
  const root = document.documentElement;
  const switcher = document.querySelector('#languages');
  if (!switcher || !document.body.classList.contains('page-invitations')) return;
  const originals = new WeakMap();
  const attrs = ['aria-label', 'title', 'placeholder', 'alt'];
  function translate(key) {
    const d = window.serandibSI;
    if (Object.hasOwn(d,key)) return d[key];
    const control = key.match(/^(Play|Pause|Retry) (essential|signature|luxury) preview$/i);
    if (control) return control[2][0].toUpperCase() + control[2].slice(1) + ' පෙරදසුන ' + d[control[1]];
    const suffix = '. Automatic tour paused.';
    if (key.endsWith(suffix)) {
      const scene = key.slice(0, -suffix.length);
      return (d[scene] || scene) + '. පෙරදසුන තාවකාලිකව නවතා ඇත.';
    }
    return key;
  }
  function update(node, attr) {
    const value = attr ? node.getAttribute(attr) : node.data;
    if (!value?.trim()) return;
    const fields = originals.get(node) || {};
    const prior = fields[attr];
    const source = prior?.shown === value ? prior.source : value;
    const key = source.trim().replace(/\s+/g, ' ');
    const local = root.lang === 'si' ? translate(key) : key;
    const shown = key === local ? source : source.replace(/\S[\s\S]*\S|\S/, () => local);
    if (shown === value) return;
    fields[attr] = {source, shown};
    originals.set(node, fields);
    if (attr) node.setAttribute(attr, shown);
    else {
      const option = node.parentElement;
      if (option.tagName === 'OPTION' && !option.hasAttribute('value')) option.value = option.value;
      node.data = shown;
    }
  }
  function visit(node) {
    if (node.nodeType === 3) {
      if (node.parentElement && !node.parentElement.closest('script,style,textarea,noscript,[translate=no]')) update(node, '');
    } else if (node.nodeType === 1) {
      if (node.matches('script,style,noscript,[translate=no]')) return;
      attrs.forEach(a => update(node,a));
      node.childNodes.forEach(visit);
    }
  }
  function set(lang) {
    document.querySelectorAll('input,textarea,select').forEach(resetPrompt);
    root.lang = lang;
    switcher.querySelectorAll('button').forEach(btn => btn.setAttribute('aria-pressed', String(btn.lang === lang)));
    visit(root);
  }
  switcher.hidden = false;
  let lang = 'en';
  try { if (localStorage.getItem('serandib.invitations.language') === 'si') lang = 'si'; } catch {}
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'en' || requested === 'si') {
    lang = requested;
    try { localStorage.setItem('serandib.invitations.language', lang); } catch {}
  }
  // Translate native validation prompts without changing acceptance rules.
  const prompts = new WeakSet();
  function resetPrompt(el) {
    if (prompts.has(el)) { el.setCustomValidity(''); prompts.delete(el); }
  }
  document.addEventListener('invalid', event => {
    const el = event.target;
    if (root.lang !== 'si' || !el.validity) return;
    let msg = window.serandibSI[el.validationMessage];
    if (!msg && !el.validity.customError) {
      if (el.validity.valueMissing) msg = el.type === 'checkbox' ? 'ඉදිරියට යාමට ඔබේ එකඟතාව අවශ්‍යයි.' : 'කරුණාකර මේ කොටස පුරවන්න.';
      else if (el.type === 'email') msg = 'කරුණාකර නිවැරදි ඊමේල් ලිපිනයක් සඳහන් කරන්න.';
      else if (el.validity.rangeUnderflow) msg = 'අවම අගය ' + el.min + 'යි.';
      else if (el.validity.rangeOverflow) msg = 'උපරිම අගය ' + el.max + 'යි.';
      else if (el.type === 'number') msg = 'නිවැරදි සංඛ්‍යාවක් ඇතුළත් කරන්න.';
    }
    if (msg) { el.setCustomValidity(msg); prompts.add(el); }
  },true);
  document.addEventListener('input', e => resetPrompt(e.target),true);
  document.addEventListener('reset', e => Array.from(e.target.elements).forEach(resetPrompt));
  set(lang);
  switcher.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    set(btn.lang);
    if (requested && location.protocol.startsWith('http')) {
      const url = new URL(location.href);
      url.searchParams.set('lang', btn.lang);
      history.replaceState(history.state, '', url);
    }
    try { localStorage.setItem('serandib.invitations.language',btn.lang); } catch {}
  });
  new MutationObserver(records => {
    if (root.lang !== 'si') return;
    for (const r of records) {
      if (r.type === 'childList') {
        r.addedNodes.forEach(visit);
      }
      else if (r.type === 'attributes') update(r.target,r.attributeName);
      else visit(r.target);
    }
  }).observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:attrs});
})();
