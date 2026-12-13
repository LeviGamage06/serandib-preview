// Read only the two public publishing tabs. Never fetch enquiry data.
(() => {
  'use strict';
  const source = 'https://docs.google.com/spreadsheets/d/1x13lRS9uviFvbHqYbvgcQex_rnBZ6vsebuLo6SKLpTg/gviz/tq?tqx=out:csv&gid=730261&range=A1:L100&headers=1';
  const header = ['Publish','Type','Target','Headline or name','Discount %','Starts (SL)','Ends (SL)','Countdown','Home ad','Image URL','Image description','Terms or quote'];
  const packages = ['Bridal','Essential','Signature','Luxury','Custom'];
  function csv(text,columns=header) {
    if (text.length > 250000) throw Error('Sheet is too large');
    let row = [], field = '', quoted = false;
    const rows = [];
    for (let i=0; i<=text.length; i++) {
      const c = text[i] ?? '\n';
      if (c === '"') {
        if (quoted && text[i+1] === '"') { field += '"'; i++; }
        else quoted = !quoted;
      } else if (!quoted && (c === ',' || c === '\n')) {
        row.push(field.trim());
        field = '';
        if (c === '\n') { rows.push(row); row = []; }
      } else field += c;
    }
    if (quoted || !columns.every((key,i) => rows[0]?.[i] === key)) throw Error('Invalid publishing header');
    return rows.slice(1);
  }
  // Date-only ends include the whole final day in Sri Lanka (UTC+05:30).
  function dateOnly(value) {
    return /^\d{4}([.-])\d\d\1\d\d$/.test(value);
  }
  function localTime(value) {
    if (dateOnly(value)) value=value.replaceAll('.','-')+' 00:00';
    if (!/^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
    const date = Date.parse(value.replace(' ','T')+':00+05:30');
    if (!Number.isFinite(date) || new Date(date+19800000).toISOString().slice(0,16).replace('T',' ') !== value) return NaN;
    return date;
  }
  function photo(url,alt) {
    if (!url || url.length>2048 || !alt || alt.length>180) return null;
    try {
      const u=new URL(url);
      if (u.protocol!=='https:' || u.username || u.password || u.port || !u.hostname.includes('.') ||
          /(\.local|\.localhost|\.\d+)$/.test(u.hostname)) return null;
      return {url:u.href,alt};
    } catch {return null;}
  }
  function read(text) {
    const offers=[], letters=[], images=new Map();
    for (const [on,type,key,title,rate,start,end,clock,home,url,alt,copy] of csv(text)) {
      if (on!=='ON' || copy==null) continue;
      const image=photo(url,alt);
      if (type==='Image' && image && !images.has(key)) images.set(key,image);
      if (title.length>100 || copy.length>550) continue;
      if (type==='Testimonial' && key==='Home' && title && copy) letters.push({title,copy,image});
      if (type!=='Offer' || !packages.includes(key) || !title || !/^\d{1,3}(\.\d{0,2})?$/.test(rate) ||
        !['','YES','NO'].includes(clock) || !['YES','NO'].includes(home) || +rate<1 || +rate>100 || copy.length>220) continue;
      const from=localTime(start), until=localTime(end)+(dateOnly(end)?86400000:0);
      if (from<until) offers.push({key,title,rate:+rate,from,until,end,clock:clock!=='NO',home:home==='YES',image,copy});
    }
    return {offers,letters,images};
  }
  function active(offers,now) {
    return packages.map(key=>offers.find(o=>o.key===key && o.from<=now && now<o.until)).filter(Boolean);
  }
  if (typeof document==='undefined') {module.exports={read,active,localTime};return;}
  const $=sel=>document.querySelector(sel);
  function el(tag,cls,content) {
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(content!=null)n.textContent=content;
    return n;
  }
  const originals=new Map();
  function register(img) {
    const key=img.src.match(/\/assets\/(?:portfolio|editorial|invitations)\/(.+?)(?:-\d+)?\.(jpg|webp)$/)?.[1];
    if(!key)return;
    const link=img.closest('.folio-open');
    originals.set(img,{key,src:img.src,set:img.srcset,alt:img.alt,link,aria:link?.getAttribute('aria-label'),caption:link?.dataset.caption,href:link?.href});
  }
  document.querySelectorAll('img').forEach(register);
  const film=$('[data-arrival-film]');
  function syncImages() {
    for (const [img,b] of originals) {
      const replacement=content.images.get(b.key);
      const src=replacement?.url||b.src;
      const pending=JSON.stringify([src,replacement?.alt]);
      if(img.dataset.pending===pending)continue;
      img.dataset.pending=pending;
      function commit(ok) {
        if (img.dataset.pending!==pending || originals.get(img)!==b) return;
        if(!ok && replacement)delete img.dataset.pending;
        img.referrerPolicy='no-referrer';
        img.srcset=ok?'':b.set;
        img.src=ok?src:b.src;
        img.alt=ok?replacement.alt:b.alt;
        if(b.link) {
          b.link.href=ok?src:b.href;
          b.link.dataset.caption=ok?replacement.alt:b.caption;
          b.link.setAttribute('aria-label',ok?'View photograph: '+replacement.alt:b.aria);
          b.link.dispatchEvent(new Event('photochange'));
        }
      }
      if(!replacement){commit(false);continue;}
      const probe=new Image();
      probe.referrerPolicy='no-referrer';
      probe.onload=()=>commit(true);
      probe.onerror=()=>commit(false);
      probe.src=src;
    }
    if(!film)return;
    const hero=content.images.get('hero');
    const swap=img=>{
      $('.cover-still')?.remove();
      if(img)film.after(img);
      film.hidden=Boolean(img);
      $('[data-arrival-toggle]').hidden=Boolean(img);
      film.dispatchEvent(new Event('coverchange'));
    };
    if(!hero){if(film.hidden)swap(null);return;}
    const current=$('.cover-still');
    if(current?.src===hero.url && current.alt===hero.alt)return;
    const img=el('img','arrival-film cover-still');
    img.alt=hero.alt;
    img.referrerPolicy='no-referrer';
    img.onload=()=>{if(content.images.get('hero')===hero)swap(img);};
    img.onerror=()=>{if(content.images.get('hero')===hero)swap(null);};
    img.src=hero.url;
  }
  $('#mood-image')?.addEventListener('moodchange',e=>{
    register(e.target);delete e.target.dataset.pending;syncImages();
  });
  function picture(image,fallback) {
    const img=el('img','edition-photo');
    img.alt=image?.alt||'';
    img.referrerPolicy='no-referrer';
    img.onerror=()=>{img.onerror=null;img.alt='';if(fallback)img.src=fallback;else img.remove();};
    img.src=image?.url||fallback;
    return img;
  }
  const canMove=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.motion!=='off';
  const slots=$('#editions'), letters=$('#letters'), select=$('[name=service]');
  let content={images:new Map(),offers:[],letters:[]},signature='',last='';
  let rotation=null;
  function gallery(host,items,build,auto) {
    if(!host)return;
    if(host===slots){clearInterval(rotation);rotation=null;}
    host.replaceChildren();
    host.hidden=!items.length;
    if(!items.length)return;
    const stage=el('div','edition-stage');
    host.append(stage);
    let current=0,paused=false,explicitPlay=false;
    const label=el('span','edition-count');
    function show(index) {
      current=(index+items.length)%items.length;
      stage.replaceChildren(build(items[current]));
      label.textContent=String(current+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
      if(canMove())stage.animate([{opacity:.4,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:520,easing:'ease-out'});
      clocks();
    }
    show(0);
    if(items.length===1)return;
    const nav=el('div','edition-nav');
    host.append(nav);
    const control=(name,text,handler)=>{
      const b=el('button','',text);
      b.type='button';b.setAttribute('aria-label',name);b.onclick=handler;nav.append(b);return b;
    };
    control('Previous slide','←',()=>show(current-1));
    nav.append(label);
    control('Next slide','→',()=>show(current+1));
    if(auto){
      const pause=control('Pause automatic rotation','Ⅱ',()=>{
        paused=!paused;
        explicitPlay=!paused;
        pause.textContent=paused?'▷':'Ⅱ';
        pause.setAttribute('aria-label',paused?'Resume automatic rotation':'Pause automatic rotation');
      });
      host.onfocusin=host.onpointerenter=()=>{explicitPlay=false;};
      rotation=setInterval(()=>{
        pause.hidden=!canMove();
        if(!paused && canMove() && !document.hidden && (explicitPlay || !host.matches(':hover,:focus-within')))show(current+1);
      },8500);
      pause.hidden=!canMove();
    }
  }
  function clocks(){
    for(const node of document.querySelectorAll('[data-until]')){
      const t=Math.max(0,Math.ceil((+node.dataset.until-Date.now())/1000));
      const values=[Math.floor(t/86400),Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60];
      const units=document.documentElement.lang==='si'?['දි','පැ','මි','තත්']:['d','h','m','s'];
      node.textContent=values.map((v,i)=>String(v).padStart(2,'0')+units[i]).join('  ');
    }
  }
  function details(o,large=false) {
    const box=el('div',large?'edition-copy':'offer-note');
    const si=document.documentElement.lang==='si';
    box.setAttribute('translate','no');
    const name=o.key==='Bridal'?'Bridal dressing':o.key+' digital invitation';
    box.append(el('span','edition-label',large?name.toUpperCase():o.title));
    box.append(el(large?'h2':'strong','',si?o.rate+'%ක වට්ටමක්':o.rate+'% off'));
    if(large)box.append(el('h3','',o.title));
    if(o.copy)box.append(el('p','',o.copy));
    const deadline=new Intl.DateTimeFormat(si?'si-LK':'en-GB',{
      timeZone:'Asia/Colombo',year:'numeric',month:'short',day:'numeric',
      ...(dateOnly(o.end)?{}:{hour:'2-digit',minute:'2-digit'})
    }).format(o.until-(dateOnly(o.end)?1:0));
    box.append(el('small','',(si?'අවසන් වන්නේ ':'Ends ')+deadline+' · '+(si?'ශ්‍රී ලංකා වේලාව':'Sri Lanka time')));
    if(o.clock){
      const timer=el('time','edition-time');
      timer.dataset.until=o.until;
      timer.dateTime=new Date(o.until).toISOString();
      timer.setAttribute('role','timer');
      box.append(timer);
    }
    if(large){
      const link=el('a','edition-link','Enquire about this offer ↗');
      link.href='consultation.html?service='+encodeURIComponent(name);
      box.append(link);
    }
    return box;
  }
  function banner(o){
    const card=el('article','edition-card');
    const key={Bridal:'crimson-bride',Essential:'garden-together',Signature:'blush-companions',Luxury:'ivory-embrace',Custom:'quiet-kiss'}[o.key];
    card.append(picture(o.image||content.images.get(key),'assets/portfolio/'+key+'.jpg'),details(o,true));
    return card;
  }
  function quote(item){
    const card=el('figure','letter');
    card.append(el('span','edition-label','WORDS FROM OUR COUPLES'));
    if(item.image)card.append(picture(item.image));
    card.append(el('blockquote','','“'+item.copy+'”'),el('figcaption','',item.title));
    return card;
  }
  function tick(){
    const offers=active(content.offers,Date.now());
    const next=JSON.stringify([offers,select?.value,document.documentElement.lang]);
    if(signature!==next){
      signature=next;
      gallery(slots,offers.filter(o=>o.home),banner,true);
      document.querySelectorAll('.offer-note').forEach(n=>n.remove());
      for(const o of offers){
        const index=packages.indexOf(o.key);
        const anchor=index===4?$('.invitation-custom p:not(.eyebrow)'):document.querySelectorAll('.tier-price')[index-1];
        if(anchor)anchor.after(details(o));
        if(!index)$('.open-pair a:last-child p')?.after(details(o));
        if(select && select.value===(index?o.key+' digital invitation':'Bridal dressing'))select.closest('label').after(details(o));
      }
    }
    clocks();
  }
  select?.addEventListener('change',tick);
  new MutationObserver(tick).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  let busy=false,lastSuccess=0;
  function discardStale(){
    if(!last || Date.now()-lastSuccess<180000)return;
    last='';content={images:new Map(),offers:[],letters:[]};
    syncImages();gallery(letters,[],quote,false);tick();
  }
  async function refresh(){
    if(busy||document.hidden)return;
    busy=true;
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const r=await fetch(source+'&minute='+Math.floor(Date.now()/60000),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
      if(!r.ok)throw Error('Publishing service unavailable');
      const text=await r.text();
      if(text!==last){
        content=read(text);
        signature="";
        syncImages();
        gallery(letters,content.letters,quote,false);
        tick();
        last=text;
      }
      else syncImages();
      lastSuccess=Date.now();
    } catch {
      discardStale();
      console.warn('Serandib website updates unavailable. Retrying in one minute.');
    } finally {busy=false;clearTimeout(timeout);}
  }
  // Separate public feed: only approved rows, grouped by the displayed client name.
  const feedback=$('#testimonials');
  if(feedback){
    const columns=['Publish','Client / Couple','Feedback','Comment','Image 1','Image 2','Image 3','Image 4','Wedding Date','Location','Project Description','Service Type','Project Preview','Latest Project'];
    const feed=source.split('&gid=')[0]+'&gid=2094481040&range=A1:N1000&headers=1';
    let previous='',pending=false,success=0;
    function screenshot(url,name){
      const file=photo(url,'Feedback from '+name.slice(0,100));
      if(!file)return null;
      const u=new URL(file.url);
      if(u.hostname==='drive.google.com'){
        const id=u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');
        if(!id||!/^[-\w]{10,}$/.test(id))return null;
        file.url='https://drive.google.com/thumbnail?sz=w1600&id='+id;
      }
      const img=el('img');
      img.loading='lazy';img.referrerPolicy='no-referrer';img.alt=file.alt;
      img.onerror=()=>{const card=img.closest('article');img.remove();if(card&&!card.querySelector('img,blockquote,p,.rn-copy'))card.remove();if(!feedback.querySelector('article'))feedback.hidden=true};
      img.src=file.url;return img;
    }
    function projects(raw){
      const groups=new Map();
      let latest=null;
      for(const row of csv(raw,columns)){
        const [on,client,quote,comment,,,,,date,place,description,service,preview,featured]=row;
        if(on?.toUpperCase()!=='YES'||!client)continue;
        const name=client.normalize('NFC').replace(/\s+/g,' ');
        const key=name.toLowerCase();
        if(!groups.has(key))groups.set(key,{name,reviews:[]});
        const project=groups.get(key);
        const links=row.slice(4,8).filter(Boolean);
        if(quote||comment||links.length)project.reviews.push({quote,comment,links});
        if(date||place||description||service||preview){
          const url=preview==='Built-in: Rajitha & Nelum'?preview:photo(preview,'Project preview')?.url;
          project.details={date,place,description,service,url};
        }
        if(featured?.toUpperCase()==='YES')latest=project;
      }
      return [...groups.values()].filter(p=>p.details||p.reviews.length).sort((a,b)=>Number(b===latest)-Number(a===latest)).map(p=>({...p,latest:p===latest}));
    }
    function projectCard(project){
      const {name,details,reviews,latest}=project;
      const card=el('article','client-project');
      const feature=el('div',details?.url?'rn-feature':'rn-summary');
      const copy=el('div','rn-copy');
      const label=[latest?'LATEST PROJECT':'',details?.service?.toUpperCase()].filter(Boolean).join('  /  ');
      if(label)copy.append(el('p','eyebrow',label));
      const parts=name.split(/\s+&\s+/);
      const title=el('h2','',parts.shift());
      if(parts.length)title.append(el('em','',' & '+parts.join(' & ')));
      copy.append(title);
      if(details){
        const line=[details.date,details.place].filter(Boolean).join('  ·  ');
        if(line)copy.append(el('p','rn-date',line));
        if(details.description)copy.append(el('p','rn-description',details.description));
        if(details.url){
          const square=el('div','rn-square');
          square.setAttribute('role','img');square.setAttribute('aria-label','Preview for '+name);
          square.dataset.preview=details.url;square.append(el('span','',name));feature.append(square);
          const toggle=el('button','rn-toggle','Play preview');
          toggle.type='button';toggle.hidden=true;copy.append(toggle);
        }
      }
      feature.append(copy);card.append(feature);
      const box=el('div','rn-feedback');
      for(const {quote,comment,links} of reviews){
        if(quote)box.append(el('blockquote','',quote));
        if(comment)box.append(el('p','',comment));
        const shots=el('div','rn-shots');
        for(const url of links){
          const image=screenshot(url,name);
          if(image)shots.append(image);
        }
        if(shots.childElementCount)box.append(shots);
      }
      if(box.childElementCount){
        card.append(el('h3','eyebrow','CLIENT FEEDBACK'),box);
      }else if(!details)return null;
      return card;
    }
    function renderFeedback(raw){
      const cards=projects(raw).map(projectCard).filter(Boolean);
      feedback.replaceChildren(...cards);
      feedback.hidden=!cards.length;
      if(!previous&&cards.length&&location.hash==='#testimonials')feedback.scrollIntoView({block:'start'});
      feedback.dispatchEvent(new Event('projects-rendered'));
    }
    async function loadReviews(){
      if(pending||document.hidden)return;
      pending=true;
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
      try{
        const res=await fetch(feed+'&minute='+Math.floor(Date.now()/60000),{signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
        if(!res.ok)throw Error();
        const raw=await res.text();
        if(!raw)throw Error();
        if(previous!==raw){renderFeedback(raw);previous=raw}
        success=Date.now();
      }catch{
        if(Date.now()-success>=180000){feedback.hidden=true;feedback.replaceChildren();feedback.dispatchEvent(new Event('projects-rendered'));previous=''}
      }finally{clearTimeout(timer);pending=false}
    }
    loadReviews();
    setInterval(loadReviews,60000);
    document.addEventListener('visibilitychange',loadReviews);
  }
  refresh();
  setInterval(refresh,60000);
  setInterval(()=>{if(!document.hidden){discardStale();tick();}},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){discardStale();tick();refresh();}});
})();
