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
    return key
      .replace(' per guest',' අයෙකුට')
      .replace('Published validity to ','වලංගු අවසන් දිනය ')
      .replace('Minimum guests: ','අවම පිරිස ')
      .replace('Maximum guests: ','උපරිම පිරිස ')
      .replaceAll('Confirm with hotel','හෝටලයෙන් විමසන්න')
      .replace(' — adjust your allowances before continuing.', ' — වෙන් කළ මුදල් වෙනස් කරන්න.')
      .replace(/^(\d+) hotels and venues across (\d+) cities and localities; (\d+) dated package records from (\d+) hotels\..*/, 'ප්‍රදේශ $2ක ස්ථාන $1ක්. හෝටල් $4ක දිනය සහිත පැකේජ $3ක්. මෙය දිවයිනේ සියලු හෝටල් නොවේ. නගර යෝජනාවක් තහවුරු කළ ස්ථානයක් සහතික නොකරයි. හවුල්කාරිත්වයක් හෝ හිස් දින අදහස් නොවේ.')
      .replace(/Search 9 provinces and 25 districts. We have listings in (\d+) districts. /,'පළාත් 9 හා දිස්ත්‍රික්ක 25 පුරා සොයන්න. දිස්ත්‍රික්ක $1ක තොරතුරු තිබේ. ')
      .replace(/(\d+) venues? match(?:es)? your location and filters./,'ගැළපෙන ස්ථාන $1යි.')
      .replace(/No verified venues match these filters. Ask us to check your preferred location./,'තහවුරු කළ ස්ථාන නැත. අපෙන් විමසන්න.')
      .replace(/(\d+) potential package match(?:es)? at (\d+) venues? · (\d+) listed venues for this location./,'ස්ථාන $3 අතරින් $2ක පැකේජ $1ක් ගැළපිය හැක.')
      .replace(/(\d+) dated package records for ([\d-]+)\..*/,'$2 සඳහා පැකේජ $1යි. දින සහ ගාස්තු හෝටලයෙන් විමසන්න.')
      .replace(/No verified rates for ([\d-]+) .*/,'$1 සඳහා තහවුරු කළ මිල නැත. වෙනත් වසරක මිල නොපෙන්වයි.')
      .replace(/No verified price for this period\..*/,'මේ කාලයට මිල විමසන්න. ඉඩකඩ තහවුරු කරගන්න.')
      .replace(/Needs confirmation \((\d+) venues, (\d+) additional packages\)/,'තහවුරු කරන්න (ස්ථාන $1, අමතර පැකේජ $2)')
      .replace(/Above your budget \((\d+) packages\)/,'අයවැයට වැඩි පැකේජ ($1)')
      .replace(/(\d+) of 3 options selected/,'3 න් $1ක් තෝරා ඇත')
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
      .replace(' still to allocate',' තව වෙන් කළ හැක').replace(' above your total budget',' මුළු අයවැයට වැඩියි')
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
  function set(lang) {
    root.lang = lang;
    switcher.querySelectorAll('button').forEach(btn => btn.setAttribute('aria-pressed', String(btn.lang === lang)));
    visit(root);
  }
  switcher.hidden = false;
  let lang = 'en';
  try { if (localStorage.getItem('serandib.language') === 'si') lang = 'si'; } catch {}
  set(lang);
  switcher.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    set(btn.lang);
    try { localStorage.setItem('serandib.language',btn.lang); } catch {}
  });
  new MutationObserver(records => {
    if (root.lang !== 'si') return;
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(visit);
      else if (r.attributeName === 'href' && r.target.tagName === 'A') localDraft(r.target);
      else if (r.type === 'attributes') update(r.target,r.attributeName);
      else visit(r.target);
    }
  }).observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:[...attrs,'href']});
})();
