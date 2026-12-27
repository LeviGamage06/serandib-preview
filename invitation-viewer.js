// All invitations run in this document. No guest accounts or remote invitations.
(() => {
  const samples = document.querySelectorAll('#closer-look .invitation-screen');
  if (!samples.length) return;
  const designs = {
    essential: { names: 'Nila & Milan', scenes: ['cover', 'letter', 'photos'],
      venue: 'The Grand Kandyan, Kandy', day: '2027-07-17T09:30:00+05:30',
      photos: [[32,209,70,95], [115,199,69,103], [197,211,66,93]] },
    signature: { names: 'Anuki & Thevin', scenes: ['cover', 'poruwa', 'photos'],
      venue: 'Galle Face Hotel, Colombo', day: '2027-08-21T09:00:00+05:30',
      photos: [[27,151,118,132], [154,151,118,132], [27,291,118,132], [154,291,118,132]] },
    luxury: { names: 'Mira & Kavi', scenes: ['cover', 'lamp', 'photos'],
      venue: 'Earl’s Regency, Kundasale, Kandy', day: '2027-12-10T16:00:00+05:30',
      photos: [[17,161,239,253], [17,430,130,102], [153,430,129,102]] }
  };

  for (const sample of samples) {
    const controls = sample.querySelector('.sample-control');
    const images = sample.querySelectorAll('img');
    controls.hidden = false;
    controls.addEventListener('click', e => {
      const step = e.target.closest('button')?.dataset.step;
      if (!step) return;
      const index = ((+sample.dataset.screen || 0) + Number(step) + images.length) % images.length;
      sample.dataset.screen = index;
      images.forEach((img, i) => { img.hidden = i !== index; });
      controls.querySelector('span').textContent = `0${index+1} / 0${images.length}`;
    });
  }

  if (!window.HTMLDialogElement?.prototype.showModal) return;
  const modal = document.createElement('dialog');
  modal.id = 'sample-viewer';
  modal.translate = false;
  const host = document.createElement('div');
  modal.append(host);
  document.body.append(modal);
  const root = host.attachShadow({mode:'open'});
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = document.querySelector('#viewer-style').href;
  const view = document.createElement('div');
  view.id = 'view';
  root.append(css,view);
  const $ = selector => root.querySelector(selector);
  const motion = () => document.documentElement.dataset.motion !== 'off' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tr = (en,si) => sinhala ? si : en;
  const button = (action, text, cls='') =>
    `<button type="button" data-go="${action}" class="${cls}">${text}</button>`;
  const title = (over, heading) => `<small>${over}</small><h2>${heading}</h2>`;
  const art = n => `assets/collection/${tier}-${n}.webp`;
  const cover = () => button('cover',tr('Cover','මුල'));
  const rsvp = () => button('reply',tr('RSVP','පිළිතුර'),'pill');
  const lang = () => button('language',tr('සිංහල','English'));
  const copyLink = () => button('copy',tr('Copy invitation link','සබැඳිය පිටපත් කරන්න'),'underline');
  let tier, design, scene, sinhala, timer, clock, photo, year, reply;

  // Crop only the photograph inside each local demonstration screen.
  function image(i) {
    const [x,y,w,h] = design.photos[i];
    return `<span class="photo" role="img" aria-label="${design.names} · ${i+1}"
      style="aspect-ratio:${w}/${h};background-image:url(${art(2)});
      background-size:${30000/w}% ${53333/h}%;background-position:${100*x/(300-w)}% ${100*y/(533.33-h)}%"></span>`;
  }

  function gallery() {
    const heading = tier === 'essential' ? 'Photographs' : tier === 'signature'
      ? tr('Golden <i>hour</i>','රන්වන් සැඳෑව') : tr('In the <i>lamplight</i>','පහන් එළියේ');
    return `${title(design.names, heading)}<div class="album">${design.photos.map((_,i) =>
      button('photo-'+i, image(i))).join('')}</div>
      <p>${tr('Touch a photograph to see it in full.','ඡායාරූපයක් විශාල කර බලන්න එය ස්පර්ශ කරන්න.')}</p>`;
  }

  function lightbox() {
    return `<div class="lightbox">${image(photo)}<div class="steps">
      ${button('prev','← '+tr('Previous','පෙර'))} ${photo+1} / ${design.photos.length}
      ${button('next',tr('Next','ඊළඟ')+' →')}</div>
      ${button('photos',tr('Back to gallery','ඡායාරූප වෙත'),'pill')}</div>`;
  }

  function countdown() {
    const left = Math.max(0, Math.floor((Date.parse(design.day)-Date.now()) / 1000));
    const values = [Math.floor(left/86400), Math.floor(left/3600)%24, Math.floor(left/60)%60, left%60];
    return values.map((v,i) => `<span>${String(v).padStart(2,'0')}<small>${
      tr(['Days','Hours','Mins','Secs'],['දින','පැය','මිනි','තත්'])[i]}</small></span>`).join('');
  }
  const schedule = rows => `<dl>${rows.map(([time,event]) =>
    `<div><dt>${time}</dt><dd>${event}</dd></div>`).join('')}</dl>`;

  function garden() {
    if (scene === 'cover') return `<button class="art cover garden" data-go="letter" aria-label="Touch the seal to open">
      <img src="${art(1)}" alt="Nila & Milan · 17 July 2027 · Kandy"><span class="seal"></span></button>`;
    const letter = `<div class="portrait">${image(1)}</div>
      <small>Together with our families</small>
      <h2><i>Nila</i> &amp; <i>Milan</i></h2>
      <p>We would love you to join us<br>as we take our wedding vows.</p>
      <h3>Saturday, 17 July 2027</h3><p>9.30 am · ${design.venue}</p>
      <div class="countdown">${countdown()}</div>
      ${button('schedule','Time & directions','underline')}`;
    const day = `${title('Saturday, 17 July 2027','Our wedding day')}
      ${schedule([['9.30 am','Welcome tea'],['10.00 am','Poruwa ceremony'],['12.30 pm','Wedding lunch'],['3.30 pm','Farewell']])}
      <h3>The Grand Kandyan</h3><p>Lady Gordon’s Drive, Kandy</p>${copyLink()}`;
    return `<div class="paper"><nav>${[['letter','Invitation'],['schedule','Schedule'],['photos','Photos']]
      .map(([key,label])=>button(key,label,key===scene?'active':'')).join('')}</nav>
      <div class="paper-content">${scene==='letter'?letter:scene==='schedule'?day:gallery()}</div>
      ${button('reply','WhatsApp RSVP','cta')}<p><i>Kindly reply by 17 June</i></p></div>
      <div class="foot">${button('cover','Close letter')} ${copyLink()}</div>`;
  }

  function signatureDay() {
    const night = scene === 'night';
    const events = night ?
      [['6.00 pm',tr('Sunset drinks','සැඳෑ පිළිගැනීම')],['7.00 pm',tr('Our first dance','අපේ පළමු නර්තනය')],['8.00 pm',tr('Dinner by the sea','මුහුද අද්දර රාත්‍රී භෝජනය')]] :
      [['9.00 am',tr('Welcome tea','තේ පැන් සංග්‍රහය')],['9.45 am',tr('Poruwa ceremony','පෝරුවේ චාරිත්‍ර')],['11.30 am',tr('Family lunch','දිවා භෝජනය')]];
    return `<div class="scenery"></div>
      ${title(tr('21 August · ','අගෝස්තු 21 · ')+(night?'Ocean Terrace':'Grand Ballroom'),
      night?tr('The <i>Night</i>','රාත්‍රී සාදය'):tr('The <i>Poruwa</i>','පෝරුවේ චාරිත්‍ර'))}
      <p>${night?tr('Meet us on the terrace as the sun slips into the sea.','හිරු බැස යන සැඳෑවේ අප සමඟ සාදයට එක්වන්න.'):
      tr('Be with us as the drums begin and we take our first steps together.','මඟුල් බෙර හඬ මැද අපේ ගමන අරඹන මොහොතට ඔබත් එක්වන්න.')}</p>
      ${schedule(events)}<strong>${design.venue}</strong><br>
      ${button(night?'poruwa':'night',night?tr('Morning ceremony','උදෑසන චාරිත්‍ර'):tr('Evening reception','සැඳෑ සාදය'),'underline')}`;
  }
  function signature() {
    const top = `<div class="top">${lang()}${rsvp()}</div>`;
    if (scene === 'cover') return `<div class="art horizon"><img src="${art(1)}" alt="Anuki & Thevin · 21 August 2027 · Colombo">
      <div class="choices">${button('poruwa',`<small>9.00 AM</small><em>${tr('Poruwa','පෝරුව')}</em><small>${tr('Enter morning','උදෑසන')}</small>`)}
      ${button('night',`<small>6.00 PM</small><em>${tr('Night','රාත්‍රිය')}</em><small>${tr('Enter evening','සැඳෑව')}</small>`)}</div></div>${top}`;
    const tabs = [['cover',tr('Cover','මුල')],['poruwa',tr('Poruwa','පෝරුව')],['night',tr('Night','රාත්‍රිය')],
      ['story',tr('Story','කතාව')],['photos',tr('Gallery','රූ')],['reply',tr('Reply','පිළිතුර')]];
    return `${top}<div class="folio ${scene}">${scene==='photos'?gallery():scene==='story'?story():signatureDay()}</div>
      <nav class="tabs">${tabs.map(([key,name]) => button(key,name,key===scene?'active':'')).join('')}</nav>`;
  }

  function story() {
    const times = tier==='luxury' ? [
      ['2020',tr('A borrowed book','ඉල්ලාගත් පොතක්'),tr('Kavi borrowed a book from Mira. Inside the cover, he found a list of all the places she wanted to see.','කවී මීරාගෙන් පොතක් ඉල්ලාගත්තා. එහි මුල් පිටුවේ මීරා යන්න ආස තැන් ලියලා තිබුණා.')],
      ['2023',tr('The train to Kandy','මහනුවරට දුම්රියෙන්'),tr('The first place we crossed off the list together was Kandy, on a rainy Sunday in July.','ජූලි මාසයේ වැහිබර ඉරිදාක අපි මුලින්ම ගියේ මහනුවරට.')],
      ['2026',tr('Back to the lake','වැව අද්දර'),tr('We came back to the lake with the same book. On the last page was a question, and Mira said yes.','ඒ පොතත් අරන් අපි නැවත වැව ළඟට ආවා. අන්තිම පිටුවේ තිබුණු ප්‍රශ්නයට මීරාගේ උත්තරය ඔව්.')]] :
      [['2021',tr('An extra cup','තවත් කෝප්පයක්'),tr('We met over tea at a friend’s house in Colombo. Hours later, everyone else had gone home.','කොළඹ යාළුවෙකුගේ ගෙදරදී අපි හමුවුණා. අපේ කතාව ඉවර වෙද්දී අනිත් හැමෝම ගෙදර ගිහින්.')],
       ['2024',tr('Sunday walks','ඉරිදා හවස්'),tr('Every Sunday, we walked along the sea until the street lamps came on.','හැම ඉරිදාවකම හවස පහන් දැල්වෙන තුරු අපි මුහුද අද්දර ඇවිද්දා.')],
       ['2026',tr('At sunset','හිරු බැස යන විට'),tr('On one of those walks, Thevin stopped to ask a question. We still remember the colour of the sky.','එදා මුහුද අද්දරදී තෙවින් මගෙන් ඇහුවා එයාගේ ජීවිතේට එකතු වෙන්න කැමතිද කියලා.')]];
    return `${title(design.names,tr('Our <i>story</i>','අපේ කතාව'))}
      <div class="memory">${image(year)}</div>
      <nav>${times.map(([date],i)=>button('year-'+i,date,year===i?'active':'')).join('')}</nav>
      <h3>${times[year][1]}</h3><p>${times[year][2]}</p>${copyLink()}`;
  }
  function weekend() {
    return `${title(tr('10 – 11 December 2027','2027 දෙසැම්බර් 10 – 11'),tr('The <i>celebrations</i>','අපේ උත්සව'))}
      <p>${design.venue}</p>
      ${schedule([['10 DEC · 4 PM',tr('Garden party','උද්‍යාන සාදය')],['11 DEC · 9 AM',tr('Poruwa ceremony','පෝරුවේ චාරිත්‍ර')],
        ['11 DEC · 7 PM',tr('Dinner & dancing','රාත්‍රී භෝජනය සහ නර්තනය')]])}
      <div class="countdown">${countdown()}</div>
      ${button('reply',tr('Let us know you’ll be there','පැමිණීම දන්වන්න'),'cta')}`;
  }

  function luxury() {
    const pages = {story:tr('Our story','අපේ කතාව'), venue:tr('Venue','ස්ථානය'),
      events:tr('Celebrations','උත්සව'), photos:tr('Gallery','ඡායාරූප'), reply:tr('RSVP','පිළිතුර')};
    const top = `<div class="top">${button('cover','M<i>K</i>','mark')}${lang()}${rsvp()}
      <button type="button" data-go="${scene==='menu'?'cover':'menu'}" aria-label="${tr('Menu','මෙනුව')}">${scene==='menu'?'✕':'☰'}</button></div>`;
    if (scene==='lamp') return `<div class="art flame"><img src="${art(0)}" alt="${tr('Lighting the wedding lamp','මංගල පහන')}">
      ${button('events',tr('Skip','ඉදිරියට'),'skip pill')}</div>`;
    if (scene==='cover') return `${top}<div class="art moon"><img src="${art(1)}" alt="Mira & Kavi · 10 – 11 December 2027 · Kandy">
      <div class="guest"><em>${tr('For Ama Perera','Ama Perera වෙත')}</em>
      ${button('lamp',tr('Open invitation','ඇරයුම විවෘත කරන්න')+'　→','cta')}</div></div>`;
    let content;
    if (scene==='menu') content = `${title(design.names,tr('Our <i>weekend</i>','අපේ සති අන්තය'))}
      <div class="menu">${Object.entries(pages).map(([key,label])=>button(key,label+'　↗')).join('')}</div>${copyLink()}`;
    if (scene==='events') content = weekend();
    if (scene==='photos') content = gallery();
    if (scene==='story') content = story();
    if (scene==='venue') content = `${title(tr('Kandy · Sri Lanka','මහනුවර · ශ්‍රී ලංකාව'),'Earl’s <i>Regency</i>')}
      <p>${design.venue}</p><div class="memory">${image(0)}</div>
      <p>${tr('Join us on the lawn on Friday afternoon. On Saturday, meet us in the ballroom for the Poruwa ceremony and again for dinner.',
        'සිකුරාදා සවස උයනේදීත් සෙනසුරාදා පෝරුවේ චාරිත්‍ර සහ රාත්‍රී භෝජනය සඳහා උත්සව ශාලාවේදීත් අප හා එක්වන්න.')}</p>
      ${button('events',pages.events,'underline')}`;
    const keys = ['story','events','venue','photos'];
    return `${top}<div class="book ${scene}">${content}</div>
      <nav class="tabs">${cover()}${keys.map(k=>button(k,pages[k],scene===k?'active':'')).join('')}</nav>`;
  }

  function response() {
    const basic = tier === 'essential';
    const meal = tier === 'luxury';
    const events = tier==='signature' ? [tr('Poruwa','පෝරුව'),tr('Night','රාත්‍රිය')] :
      [tr('Garden party','උද්‍යාන සාදය'),tr('Poruwa','පෝරුව'),tr('Dinner','රාත්‍රී භෝජනය')];
    const note = tr('Sample only. No reply is sent or saved.','මෙය ආදර්ශයක් පමණයි. ඔබේ පිළිතුර යැවීමක් හෝ ගබඩා කිරීමක් සිදු නොවේ.');
    const heading = basic ? 'WhatsApp RSVP' : tr('Kindly <i>reply</i>','කරුණාකර පිළිතුරු දෙන්න');
    const message = reply && reply.yes ? tr('I’d love to join you','මම සතුටින් සහභාගි වෙනවා') :
      tr('I’m sorry I can’t be there. Wishing you both a beautiful day!','මට සහභාගි වෙන්න නොහැකි වීම ගැන කනගාටුයි. දෙදෙනාටම සුබ පැතුම්!');
    const preview = `<section role="status"><small>${tr('Reply preview','පිළිතුරේ පෙරදසුන')}</small>
      <h3>${design.names}</h3><p>${message}${reply?.yes?' · '+reply.count+' '+tr('attending','දෙනෙක්'):''}</p>
      <p id="attendance"></p><p>${note}</p></section>
      ${button('reply',tr('Edit reply','පිළිතුර වෙනස් කරන්න'),'cta')}`;
    return `<div class="reply">${title(design.names,heading)}
      ${scene==='preview'?preview:`<p>${note}</p><form autocomplete="off">
        <fieldset><legend>${tr('Can you join us?','ඔබට සහභාගි විය හැකිද?')}</legend>
          <label><input type="radio" name="attend" value="yes" checked> ${tr('Joyfully accept','සතුටින් පිළිගන්නවා')}</label>
          <label><input type="radio" name="attend" value="no"> ${tr('With regrets','සහභාගි විය නොහැකියි')}</label></fieldset>
        <fieldset class="details">
          <label>${tr('Guests','අමුත්තන්')} <select name="count"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
          ${basic?'':events.map(event=>`<label><input type="checkbox" name="event" value="${event}" checked> ${event}</label>`).join('')}
          ${meal?`<label>${tr('Meal','ආහාර')}<select name="meal"><option>${tr('Standard','සාමාන්‍ය')}</option><option>${tr('Vegetarian','නිර්මාංශ')}</option><option>${tr('Vegan','වීගන්')}</option></select></label>`:''}
        </fieldset><button type="submit" class="cta">${tr('Preview reply','පිළිතුර බලන්න')}</button>
      </form>`}
      ${button(basic?'letter':tier==='luxury'?'events':'cover',tr('Back to invitation','ඇරයුම වෙත'),'underline')}</div>`;
  }

  function show(next) {
    clearTimeout(timer);
    clearInterval(clock);
    scene = next;
    const body = scene==='photo' ? lightbox() : ['reply','preview'].includes(scene) ? response() :
      tier==='essential' ? garden() : tier==='signature' ? signature() : luxury();
    const label = tier[0].toUpperCase()+tier.slice(1);
    modal.setAttribute('aria-label',label+' · '+design.names);
    view.lang = sinhala ? 'si' : 'en';
    view.className = tier + (motion()?'':' still');
    view.innerHTML = `<div class="bar"><span>Serandib　/　${label}</span>
      ${button('close',tr('Close','වසන්න')+'　✕')}</div>
      <div class="stage ${scene}" tabindex="-1">${body}</div>`;
    const target = $('.stage');
    if (modal.open) target.focus({preventScroll:true});
    if ($('.countdown')) clock = setInterval(()=>{ $('.countdown').innerHTML = countdown(); },1000);
    if (scene==='lamp' && motion()) timer = setTimeout(()=>show('events'),3000);
    if (scene==='preview') $('#attendance').textContent = reply.yes ?
      [...reply.events,reply.meal].filter(Boolean).join(' · ') : '';
    if (scene==='reply' && reply) {
      const f = $('form');
      f.elements.attend.value = reply.yes?'yes':'no';
      f.elements.count.value = reply.count;
      f.querySelectorAll('[name=event]').forEach(box=>{box.checked = reply.events.includes(box.value)});
      if (f.elements.meal) f.elements.meal.value = reply.meal;
      $('.details').hidden = !reply.yes;
    }
  }

  root.addEventListener('change',e=>{
    if (e.target.name==='attend') {
      $('.details').hidden = e.target.value==='no';
      $('[name=event]')?.setCustomValidity('');
    }
    if (e.target.name==='event') e.target.form.querySelector('[name=event]').setCustomValidity('');
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();
    const data = new FormData(e.target);
    const yes = data.get('attend')==='yes';
    const events = data.getAll('event');
    if (yes && tier!=='essential' && !events.length) {
      const box = $('[name=event]');
      box.setCustomValidity(tr('Choose at least one event.','අවම වශයෙන් එක් උත්සවයක් තෝරන්න.'));
      box.reportValidity();
      return;
    }
    reply = { yes, events, count:data.get('count'), meal:data.get('meal') };
    show('preview');
  });

  root.addEventListener('click', async e=>{
    const control = e.target.closest('[data-go]');
    if (!control) return;
    const action = control.dataset.go;
    if (action==='close') return modal.close();
    if (action==='copy') {
      const url = new URL(location.href);
      url.search = '';
      url.hash = tier+'-demo';
      try {
        await navigator.clipboard.writeText(url.href);
        control.textContent = tr('Link copied','සබැඳිය පිටපත් කළා');
      } catch {
        const field = document.createElement('input');
        field.readOnly = true;
        field.value = url.href;
        control.replaceWith(field);
        field.select();
      }
      return;
    }
    if (action==='language') {
      sinhala = !sinhala;
      reply = null;
      return show(scene);
    }
    if (action.startsWith('year-')) { year = +action.slice(5); return show('story'); }
    if (action.startsWith('photo-')) { photo = +action.slice(6); return show('photo'); }
    if (action==='prev'||action==='next') {
      const n = design.photos.length;
      photo = (photo+n+(action==='prev'?-1:1))%n;
      return show('photo');
    }
    show(action);
  });

  function openDemo(key,screen=0) {
    tier = key;
    design = designs[tier];
    sinhala = tier!=='essential' && document.documentElement.lang.startsWith('si');
    reply = null;
    year = 0;
    show(design.scenes[screen]);
    if (!modal.open) modal.showModal();
  }
  function syncLocation() {
    const key = Object.keys(designs).find(k=>location.hash==='#'+k+'-demo');
    if (key) openDemo(key);
    else if (modal.open) modal.close();
  }
  modal.addEventListener('click',e=>{ if (e.target===modal) modal.close(); });
  modal.addEventListener('close',()=>{
    clearTimeout(timer);
    clearInterval(clock);
    reply = null;
    view.replaceChildren();
    if (location.hash==='#'+tier+'-demo') {
      if (history.state?.sample===tier) history.back();
      else history.replaceState(history.state,'',location.pathname+location.search);
    }
  });
  for (const key of Object.keys(designs)) {
    document.querySelectorAll(`a[href="#${key}-demo"]`).forEach(link=>{
      link.setAttribute('aria-haspopup','dialog');
      link.addEventListener('click',e=>{
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        history.pushState({sample:key},'',link.hash);
        const article = link.closest('.invitation-screen');
        openDemo(key,Number(article?.dataset.screen)||0);
      });
    });
  }
  window.addEventListener('hashchange',syncLocation);
  syncLocation();
})();
