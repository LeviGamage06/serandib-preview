// Keep the original copy on each node. Never replace controls or rewrite form values.
(() => {
  const root = document.documentElement;
  const switcher = document.querySelector('#languages');
  const originals = new WeakMap();
  const attrs = ['aria-label', 'title', 'placeholder', 'alt'];
  function translate(key) {
    const d = window.serandibSI;
    if (Object.hasOwn(d,key)) return d[key];
    const place = s => Object.hasOwn(d,s) ? d[s] : s;
    if (key.includes(' · ')) {
      const parts = key.split(' · ');
      if (parts.every(part => Object.hasOwn(d,part) || /^\d+$/.test(part))) return parts.map(place).join(' · ');
    }
    return key
      .replace(/^0 potential package matches at 0 venues · (\d+) listed venues for this location\./,'මෙහි ඇති ස්ථාන $1 අතරින් ඔබේ අයවැයට ගැළපෙන පැකේජයක් තවම තහවුරු වී නැහැ.')
      .replace(/^(\d+) selection\(s\) no longer match your search\..*/,'ඔබේ තේරීම් අතරින් $1ක් නව සෙවුමට ගැළපෙන්නේ නැහැ. අනෙක් තේරීම් එලෙසම තිබෙනවා.')
      .replace(/^Published package comparison for (\d+) guests in (.*)/,(_,n,town)=>place(town)+' · අමුත්තන් '+n+'ක් සඳහා පැකේජ සැසඳීම')
      .replace(/^([A-Za-z -]+) · (\d+) packages?$/,(_,town,n)=>place(town)+' · පැකේජ '+n)
      .replace(/Through ([\d-]+)/,'$1 දක්වා')
      .replace(/(LKR [\d,]+) × (\d+) guests/,'අමුත්තන් $2 × $1')
      .replace(/(LKR [\d,]+) left before unconfirmed costs/,'ඉතිරිය $1 (තහවුරු නොකළ වියදම්වලට පෙර)')
      .replace(/(LKR [\d,]+) above your budget/,'වෙන් කළ මුදලට වඩා $1 වැඩියි')
      .replace(' per guest',' අයෙකුට')
      .replace('Published validity to ','වලංගු අවසන් දිනය ')
      .replace('Minimum guests: ','අවම පිරිස ')
      .replace('Maximum guests: ','උපරිම පිරිස ')
      .replaceAll('Confirm with hotel','හෝටලයෙන් විමසන්න')
      .replace(' — adjust your allowances before continuing.', ' — ඉදිරියට යන්න කලින් වෙන් කළ මුදල් වෙනස් කරන්න.')
      .replace(/^(\d+) hotels and venues across (\d+) cities and localities; (\d+) dated package records from (\d+) hotels\..*/, 'දැනට ප්‍රදේශ $2ක උත්සව ස්ථාන $1ක් මෙහි තිබෙනවා. ඉන් හෝටල් $4ක පැකේජ $3කට අදාළ දින සහ මිල තහවුරු කර තිබෙනවා. දිවයිනේ සෑම හෝටලයක්ම මෙහි නැහැ. නගරයක් යෝජනා කළත් එහි ස්ථාන පිළිබඳ තොරතුරු අපට නොතිබිය හැකියි. හෝටලයක නම මෙහි තිබීමෙන් අප සමඟ හවුල්කාරිත්වයක් හෝ ඔබේ දිනය ලබාගත හැකි බවක් අදහස් වෙන්නේ නැහැ.')
      .replace(/Search 9 provinces and 25 districts. We have listings in (\d+) districts. /,'පළාත් 9 සහ දිස්ත්‍රික්ක 25 පුරාම සොයන්න පුළුවන්. දැනට දිස්ත්‍රික්ක $1ක තොරතුරු තිබෙනවා. ')
      .replace(/(\d+) venues? match(?:es)? your location and filters./,'ගැළපෙන ස්ථාන $1යි.')
      .replace(/No verified venues match these filters. Ask us to check your preferred location./,'ඔබේ තේරීම්වලට ගැළපෙන තැනක් තවම ලැයිස්තුවේ නැහැ. ඔබ කැමති තැන ගැන අපෙන් විමසන්න.')
      .replace(/(\d+) potential package match(?:es)? at (\d+) venues? · (\d+) listed venues for this location./,'මේ ප්‍රදේශයේ ස්ථාන $3ක් තිබෙනවා. ඉන් ස්ථාන $2ක පැකේජ $1ක් ඔබ වෙන් කළ මුදලට ගැළපෙන බව පෙනෙනවා.')
      .replace(/(\d+) dated package records for ([\d-]+)\..*/,'$2 සඳහා පැකේජ $1යි. දින සහ ගාස්තු හෝටලයෙන් විමසන්න.')
      .replace(/No verified rates for ([\d-]+) .*/,'$1 සඳහා තහවුරු කළ මිල නැත. වෙනත් වසරක මිල නොපෙන්වයි.')
      .replace(/No verified price for this period\..*/,'මේ කාලයට මිල විමසන්න. ඉඩකඩ තහවුරු කරගන්න.')
      .replace(/Needs confirmation \((\d+) venues, (\d+) additional packages\)/,'තහවුරු කරන්න (ස්ථාන $1, අමතර පැකේජ $2)')
      .replace(/Above your budget \((\d+) packages\)/,'අයවැයට වැඩි පැකේජ ($1)')
      .replace('Comparison table is below the matching venues.', 'සැසඳීමේ වගුව ප්‍රතිඵලවලට පහළින් බලන්න.')
      .replace(/(\d+) of 3 options selected/,'3න් $1ක් තෝරාගෙන තිබෙනවා')
      .replace(/(\d+) packages?\b/,'පැකේජ $1')
      .replace(/(\d+) possibilities/,'තේරීම් $1')
      .replace(/^(Possibilities in |Venues in )(.+)/,(_,a,b)=>'ස්ථාන · '+place(b))
      .replace(/([A-Za-z ]+) District · ([A-Za-z ]+) Province/,(_,a,b)=>place(a.trim())+' දිස්ත්‍රික්කය · '+place(b)+' පළාත')
      .replace(/Published settings · /,'පරිසරය · ').replace(/\bindoor\b/g,'ගෘහස්ථ').replace(/\boutdoor\b/g,'එළිමහන්')
      .replace(' · Packages',' · පැකේජ').replace('Request a quote for ','මිල විමසන්න · ')
      .replace('Brochure year','පත්‍රිකාවේ වසර').replace('Published rate valid until ','මිල වලංගු අවසන් දිනය ')
      .replace('Source checked','මූලාශ්‍රය බැලූ දිනය').replace('Checked ','බැලූ දිනය ').replace('Through ','දක්වා ').replace('Not included in budget matches','අයවැය සැසඳීමට ඇතුළත් නැත')
      .replace(' / guest',' / අයෙකුට').replace(' service + taxes',' සේවා හා බදු').replace(/(\d+) guests/,'අමුත්තන් $1')
      .replace(' above your budget',' අයවැයට වැඩියි').replace(' left before unconfirmed costs',' ඉතිරි (තහවුරු නොකළ වියදම්වලට පෙර)')
      .replace(' still to allocate','  තව වෙන් කරන්න පුළුවන්').replace(' above your total budget',' මුළු අයවැයට වැඩියි')
      .replace(' calculated subtotal',' උප එකතුව')
      .replace(/Venue allowance: (LKR [\d,]+)\..*/,'ස්ථාන අයවැය $1. නව මිල හෝටලයෙන් තහවුරු කරන්න. සබැඳිය ඇති අයට තේරීම් හා සෙවුම් විස්තර පෙනේ.')
      .replace(/Your (\d+) shortlisted selections will be included in your enquiry./,'ඔබේ තේරීම් $1ක් විමසීමට එක් කර ඇත.');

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
      if (node.tagName === 'A') localDraft(node);
      attrs.forEach(a => update(node,a));
      node.childNodes.forEach(visit);
    }
  }
  const drafts = new WeakMap();
  function localDraft(a) {
    if (!a.href.startsWith('https://wa.me/94707675485?text=')) return;
    const saved = drafts.get(a);
    const source = saved?.shown === a.href ? saved.source : a.href;
    const url = new URL(source);
    const msg = url.searchParams.get('text');
    if (!msg.startsWith('Hello Chami & Levi, please help us confirm wedding venue')) return;
    if (root.lang === 'en') { a.href = source; return; }
    url.searchParams.set('text',msg
      .replace('Hello Chami & Levi, please help us confirm wedding venue prices and availability.', 'ආයුබෝවන් චාමි සහ ලෙවි, මංගල ස්ථානයේ මිල හා දිනය තහවුරු කිරීමට සහාය අවශ්‍යයි.')
      .replace('Location:', 'ස්ථානය:').replace('Setting:', 'පරිසරය:')
      .replace('Wedding year:', 'මංගල වසර:').replace('Guests:', 'අමුත්තන්:')
      .replace('Hotel / venue budget:', 'හෝටල් අයවැය:').replace('Wedding date:', 'මංගල දිනය:')
      .replace('Still deciding','තවම තීරණය කර නැත').replace('Open to suggestions','යෝජනා පිළිගනිමු')
      .replace('Extra-cost allowance:', 'අමතර වියදම්:').replaceAll('calculated subtotal', 'උප එකතුව')
      .replace('Please confirm applicable taxes, venue fees, minimum attendance, inclusions and date availability.', 'බදු, ගාස්තු, අවම පිරිස, සේවා හා දිනය තහවුරු කරන්න.'));
    drafts.set(a,{source, shown:url.href});
    if (a.href !== url.href) a.href = url.href;
  }
  // Use local names for city suggestions. Keep arbitrary text typed by the couple intact.
  const town = document.querySelector('input[name=city][list]');
  const list = town?.list;
  const cityOption = new WeakMap();
  function localiseTown(lang) {
    if (!list) return;
    for (const option of list.options) {
      const canonical = cityOption.get(option) || option.value;
      cityOption.set(option, canonical);
      const name = lang === 'si' ? window.serandibSI[canonical] : null;
      if (town.value === option.value && !town.matches(':focus')) town.value = name || canonical;
      option.value = name || canonical;
    }
  }
  function set(lang) {
    document.querySelectorAll('input,textarea,select').forEach(resetPrompt);
    root.lang = lang;
    switcher.querySelectorAll('button').forEach(btn => btn.setAttribute('aria-pressed', String(btn.lang === lang)));
    visit(root);
    localiseTown(lang);
  }
  switcher.hidden = false;
  let lang = 'en';
  try { if (localStorage.getItem('serandib.language') === 'si') lang = 'si'; } catch {}
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'en' || requested === 'si') {
    lang = requested;
    try { localStorage.setItem('serandib.language', lang); } catch {}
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
    try { localStorage.setItem('serandib.language',btn.lang); } catch {}
  });
  new MutationObserver(records => {
    if (root.lang !== 'si') return;
    for (const r of records) {
      if (r.type === 'childList') {
        r.addedNodes.forEach(visit);
        if (r.target === list) localiseTown(root.lang);
      }
      else if (r.attributeName === 'href' && r.target.tagName === 'A') localDraft(r.target);
      else if (r.type === 'attributes') update(r.target,r.attributeName);
      else visit(r.target);
    }
  }).observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:[...attrs,'href']});
})();
