/* Progressive media and enquiry enhancement. All business controllers are retained. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canAnimate = () =>
    !reduced.matches && root.dataset.motion !== "off" && !document.hidden;
  const claimSound = (media) => {
    document.querySelectorAll("audio,video").forEach((other) => {
      if (other === media || other.muted) return;
      other.pause();
      if (other.tagName === "VIDEO") other.muted = true;
    });
  };
  const cover = document.querySelector(".arrival-cover[data-welcome-cover]");
  const welcome = cover?.querySelector(".arrival-welcome");
  const homePath = location.pathname.replace(/\/index\.html$/, "/");
  if (welcome && window.top === window && (homePath === "/" || homePath === "/serandib-preview/")) {
    const audio = welcome.querySelector("#welcome-voice");
    const stopButton = welcome.querySelector("[data-voice-stop]");
    const status = welcome.querySelector(".voice-status");
    let active = false;
    let pending = true;
    function startWelcome() {
      if (!pending || document.hidden) return;
      pending = false;
      active = true;
      audio.currentTime = 0;
      audio.play().catch((error) => {
        if (!active || !audio.paused) return;
        stop();
        if (error.name === "NotAllowedError") welcome.dataset.voiceState = "blocked";
      });
    }
    function stop() {
      active = false;
      audio.pause();
      stopButton.hidden = true;
      welcome.dataset.voiceState = "silent";
      status.textContent = "";
    }
    stopButton.addEventListener("click", stop);
    audio.addEventListener("play", () => {
      if (!active || document.hidden) stop();
    });
    audio.addEventListener("playing", () => {
      if (!active || document.hidden) return stop();
      claimSound(audio);
      stopButton.hidden = false;
      welcome.dataset.voiceState = "playing";
      status.textContent = "Welcome to Serandib.";
    });
    audio.addEventListener("timeupdate", () => {
      if (active && audio.duration > 0)
        welcome.style.setProperty("--voice-progress", Math.min(100, audio.currentTime / audio.duration * 100) + "%");
    });
    for (const event of ["ended", "error", "pause"]) audio.addEventListener(event, stop);
    window.addEventListener("pagehide", () => {
      pending = false;
      stop();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) pending = true;
      startWelcome();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else startWelcome();
    });
    startWelcome();
  }
  const arrival = document.querySelector("[data-arrival-film]");
  if (arrival) {
    const button = document.querySelector("[data-arrival-toggle]");
    let manual = false,
      visible = true,
      failed = false;
    arrival.muted = true;
    arrival.defaultMuted = true;
    button.hidden = false;
    const update = () => {
      button.textContent =
        failed || arrival.error
          ? "Film unavailable"
          : arrival.paused
            ? "Play welcome film"
            : "Pause welcome film";
      button.disabled = failed || Boolean(arrival.error);
    };
    const sync = () => {
      if (arrival.hidden || !canAnimate() || manual || !visible || failed) arrival.pause();
      else void arrival.play().catch(update);
      update();
    };
    arrival.addEventListener("coverchange", sync);
    arrival.addEventListener("playing", update);
    arrival.addEventListener("pause", update);
    const failArrival = () => {
      failed = true;
      arrival.pause();
      update();
    };
    arrival.addEventListener("error", failArrival, true);
    if (arrival.error) failArrival();
    button.addEventListener("click", () => {
      if (!arrival.paused) {
        manual = true;
        arrival.pause();
      } else {
        manual = false;
        void arrival.play().catch(update);
      }
      update();
    });
    const observer = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      sync();
    });
    observer.observe(arrival);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    new MutationObserver(sync).observe(root, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
    sync();
  }
  const brief = document.getElementById("custom-brief");
  if (brief)
    brief.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!brief.reportValidity()) return;
      const features = [
          ...brief.querySelectorAll("[name=features]:checked"),
        ].map((e) => e.value),
        status = document.getElementById("brief-status");
      if (!features.length) {
        status.textContent = "Choose at least one detail to begin your brief.";
        status.classList.add("brief-error");
        brief.querySelector("[name=features]").focus();
        return;
      }
      const budget = brief.elements.custom_budget.value;
      const text =
        "My custom invitation brief: " +
        features.join(", ") +
        (budget
          ? ". Preferred budget: LKR " + Number(budget).toLocaleString("en-LK")
          : "") +
        ". Please help me explore the options and a separate quotation.";
      const url = new URL("consultation.html", location.href);
      url.searchParams.set("service", "Custom digital invitation");
      url.searchParams.set("brief", text);
      location.href = url.href;
    });
  const vision = document.querySelector("[name=vision]");
  if (vision) {
    const text = new URLSearchParams(location.search).get("brief");
    if (text && text.length <= 2000) vision.value = text;
  }
  // Small, interruptible entrance reveals; content stays readable without JavaScript.
  const entrances = new Set();
  const stopEntrances = () => {
    if (!canAnimate()) {
      for (const a of entrances) a.cancel();
      entrances.clear();
    }
  };
  reduced.addEventListener("change", stopEntrances);
  document.addEventListener("visibilitychange", stopEntrances);
  new MutationObserver(stopEntrances).observe(root, {
    attributes: true,
    attributeFilter: ["data-motion"],
  });
  if (canAnimate() && document.querySelector(".arrival-copy")) {
    document
      .querySelectorAll(
        ".arrival-kicker,.arrival-copy h1,.arrival-intro,.arrival-copy>.maison-button",
      )
      .forEach((el, i) => {
        const a = el.animate(
          [
            { opacity: 0.1, transform: "translateY(18px)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 850,
            delay: i * 100,
            easing: "cubic-bezier(.2,.8,.2,1)",
            fill: "backwards",
          },
        );
        entrances.add(a);
        a.onfinish = a.oncancel = () => entrances.delete(a);
      });
  }
})();

// Both enquiry paths use the same published catalog. No client details go to this feed.
(() => {
  const defaults=['Bridal dressing','Essential digital invitation','Signature digital invitation','Luxury digital invitation','Custom digital invitation'];
  const subscribers=new Set();
  let catalog=null,pending,updated=0,serial=0;
  function refresh(){
    if(pending)return pending;
    const key='serandibCatalog'+Date.now()+'_'+(++serial);
    pending=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const finish=data=>{
        clearTimeout(timer);script.remove();delete window[key];
        if(!data){reject(Error('Services unavailable'));return}
        catalog=data;updated=Date.now();resolve(data);
        subscribers.forEach(fn=>fn());
      };
      const timer=setTimeout(()=>finish(),9500);
      window[key]=result=>{
        const table=result?.table;
        if(result?.status!=='ok'||table?.cols?.[3]?.label!=='Service name'||table.cols[2].label!=='Applies to')return finish();
        const names=[],codes=new Map();
        for(const {c} of table.rows){
          const [code,status,target,name]=[0,1,2,3].map(i=>String(c[i]?.f??c[i]?.v??'').trim());
          if(name&&!names.includes(name))names.push(name);
          if(code&&status==='ON'&&target)codes.set(code,target);
        }
        finish({names,codes});
      };
      script.onerror=()=>finish();script.referrerPolicy='no-referrer';
      script.src='https://docs.google.com/spreadsheets/d/1x13lRS9uviFvbHqYbvgcQex_rnBZ6vsebuLo6SKLpTg/gviz/tq?gid=2134105916&headers=1&range=A:D&tqx=responseHandler:'+key;
      document.head.append(script);
    }).finally(()=>{pending=null});
    return pending;
  }
  function updateIfNeeded(){
    if(document.visibilityState==='visible'&&Date.now()-updated>45000)refresh().catch(()=>{});
  }
  document.addEventListener('visibilitychange',updateIfNeeded);
  setInterval(()=>{if([...subscribers].length&&(document.querySelector('#consultation-form') || document.querySelector('#serandib-wa')?.shadowRoot?.querySelector('#toggle[aria-expanded=true]')))updateIfNeeded()},60000);
  window.serandibServices=(host, compact=false, initial='')=>{
    const root=host.attachShadow({mode:'open'});
    root.innerHTML=`<style>
      :host{display:block;margin:0 0 18px;font:15px/1.48 Inter,system-ui,sans-serif;color:#073044;letter-spacing:0;text-transform:none}
      :host([hidden]),[hidden]{display:none!important}
      *{box-sizing:border-box}
      fieldset{border:0;margin:0;min-width:0;padding:0}
      legend{font-size:17px;font-weight:600;letter-spacing:-.02em;padding:0}
      .hint{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:#234957;margin:4px 0 12px}
      .count{color:#78553e;white-space:nowrap}
      .choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(225px,100%),1fr));gap:9px}
      .choices label{background:#fffefa;border:1px solid #788484;border-radius:12px;min-height:52px;padding:12px;display:flex;gap:10px;align-items:center;font-weight:500;font-size:14px;cursor:pointer;overflow-wrap:anywhere;transition:background .16s,border-color .16s}
      .choices label:hover{border-color:#78553e}
      .choices label:has(:checked){background:#f6f0e6;border-color:#78553e;color:#073044}
      input[type=checkbox]{width:18px;height:18px;accent-color:#073044;flex:none;margin:0}
      input:focus-visible,button:focus-visible{outline:2px solid #073044;outline-offset:3px}
      .promo{margin-top:14px;padding:14px 16px;border-radius:13px;background:#f7f5f0}
      .promo label{font-size:14px;font-weight:600;display:block}
      .promo small{font-size:13px;font-weight:400;color:#234957}
      .line{display:flex;gap:8px;margin:9px 0 0}
      input[type=text]{flex:1;min-width:0;width:100%;background:white;border:1px solid #788484;border-radius:9px;font:400 16px Inter,system-ui;color:#073044;padding:12px 10px}
      button{border:none;border-radius:10px;font:600 14px Inter,system-ui;cursor:pointer;background:#073044;color:white;padding:0 15px}
      .note,.error{font-size:14px;color:#943b25;overflow-wrap:anywhere}
      .note:not(:empty),.error:not(:empty){margin-top:9px}
      .ok{color:#0b6048}
      .small .choices{grid-template-columns:1fr;gap:6px}
      .small .choices label{min-height:44px;padding:9px}
      .small .promo{padding:11px}
      .small legend{font-size:15px}
      .choices label:focus-within{outline:2px solid #073044;outline-offset:2px}
      @media(max-width:380px){.hint,.line{flex-wrap:wrap}.line input[type=text]{flex-basis:100%}.line button{width:100%;min-height:44px}}
      @media(prefers-reduced-motion:reduce){.choices label{transition:none}}
    </style>
    <fieldset class="${compact?'small':''}"><legend>How can we help?</legend>
    <div class="hint"><span>Select all that apply.</span><span class="count" aria-live="polite"></span></div>
    <div class="choices"></div><div class="error" role="alert"></div>
    <div hidden class="promo"><label for="discount">Coupon code <small>(optional)</small></label>
    <div class="line"><input id="discount" type="text" autocomplete="off" spellcheck="false" placeholder="Enter code" aria-describedby="discount-info"><button type="button">Apply</button></div>
    <div class="note" role="status" id="discount-info"></div></div></fieldset>`;
    const $=q=>root.querySelector(q),field=$('input[type=text]'),note=$('.note'),error=$('.error'),group=$('.choices');
    let wanted=initial,target='',timer,lastNames='',rev=0;
    const selected=()=>[...group.querySelectorAll(':checked')].map(x=>x.value);
    function message(text,ok=false){
      note.classList.toggle('ok',ok);note.textContent=text;
      field.setAttribute('aria-invalid',String(!!text&&!ok&&!text.startsWith('Checking')));
    }
    function validate(){
      clearTimeout(timer);
      const code=field.value.trim(), names=selected();
      target='';
      if(!code){message('');return true}
      if(!catalog||Date.now()-updated>60000){
        message('Checking coupon…');const ticket=++rev;
        refresh().catch(()=>{if(ticket===rev)message('Could not check this code. Retry or clear it to continue.')});return false;
      }
      const assigned=catalog.codes.get(code);
      if(!assigned){message('Invalid coupon code. Check it or clear it to continue.');return false}
      if(!names.includes(assigned)){message('This code is only for '+assigned+'. Select that service or clear the code.');return false}
      target=assigned;
      message('Congratulations! Your discount applies to '+target+' only. Serandib will contact you with the details.',true);
      return true;
    }
    function sync(){
      const names=selected();
      $('.count').textContent=names.length+' selected';
      if(names.length)error.textContent='';
      if(!names.length || (target&&!names.includes(target))){field.value='';target='';rev++;message('')}
      $('.promo').hidden=!names.length;
      if(field.value.trim())validate();
    }
    function paint(){
      const before = JSON.stringify([selected(),target,field.value]);
      const names=catalog?catalog.names:defaults;
      if(JSON.stringify(names)!==lastNames){
        const keep=selected();lastNames=JSON.stringify(names);
        group.replaceChildren(...names.map(n=>{
          const label=document.createElement('label'),input=document.createElement('input');
          input.type='checkbox';input.value=n;input.checked=keep.includes(n)||wanted===n;
          label.append(input,document.createTextNode(n));return label;
        }));
        if(catalog)wanted='';
      }
      sync();
      if (before !== JSON.stringify([selected(),target,field.value])) host.dispatchEvent(new Event('servicechange'));
    }
    group.onchange=()=>{wanted='';sync();host.dispatchEvent(new Event('servicechange'))};
    field.oninput=()=>{host.dispatchEvent(new Event('servicechange'));rev++;target='';clearTimeout(timer);message('');if(field.value.trim())timer=setTimeout(validate,330)};
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();validate()}};
    $('button').onclick=validate;
    subscribers.add(paint);paint();
    const update=()=>{if(Date.now()-updated>30000)refresh().catch(()=>{if(field.value.trim())message('Retry or clear the code to continue.')})};
    if(!compact)update();
    return {selected,update,select(n){wanted=n;const c=[...group.children].map(l=>l.firstChild).find(x=>x.value===n);if(c)c.checked=true;sync();update()},
      valid(){
        if(!compact&&!selected().length){error.textContent='Please choose at least one service.';group.querySelector('input')?.focus();return false}
        if(!validate()){field.focus();return false}
        return true;
      },
      get code(){return target?field.value.trim():''},get target(){return target}};
  };
})();

/* Website WhatsApp enquiries. Only the final action submits the form. */
(() => {
  if (window.self !== window.top || document.getElementById('serandib-wa') ||
      /\/(?:admin|404)\.html$/.test(location.pathname)) return;
  const host = document.createElement('div');
  host.id = 'serandib-wa';
  document.body.append(host);
  const ui = host.attachShadow({mode:'open'});
  ui.innerHTML = `
    <style>
      :host{all:initial;position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483000;font:15px/1.45 Inter,system-ui,sans-serif;color:#073044}
      *{box-sizing:border-box}
      [hidden],#toggle[hidden]{display:none!important}
      button,a{cursor:pointer;font:inherit}
      button{border:0;background:none;color:inherit}
      #toggle{display:grid;place-items:center;border-radius:50%;background:#087459;color:white;width:56px;height:56px;box-shadow:0 5px 20px #07304433}
      #toggle[aria-expanded=true] svg,#toggle[aria-expanded=false] span{display:none}
      #toggle span{font-size:29px}
      section{position:absolute;bottom:68px;right:0;width:min(336px,calc(100vw - 32px));max-height:calc(100dvh - 108px);overflow:auto;background:white;border:1px solid #dfe7e4;border-radius:18px;box-shadow:0 10px 42px #07304429;padding:20px}
      h2{font-size:18px;margin:0 0 3px;font-weight:650}
      small,p{display:block;color:#234957;font-size:13px;margin:0 0 14px}
      progress{display:block;width:100%;height:6px;accent-color:#073044;margin:14px 0}
      label{font-weight:600;display:block}
      input,textarea{font:400 16px/1.4 Inter,system-ui;width:100%;padding:12px;margin:7px 0 13px;border:1px solid #788484;border-radius:10px;color:#073044;resize:vertical}
      :focus-visible{outline:2px solid #073044;outline-offset:2px}
      footer{display:flex;gap:8px}
      #next,a{background:#073044;color:white;border-radius:24px;flex:1;text-align:center;text-decoration:none;font-weight:600;padding:12px 8px}
      #error{color:#a03125;margin-bottom:9px}
      #error:empty{display:none}
      #back{min-width:48px;min-height:44px}
      section{overscroll-behavior:contain;scroll-padding-block:12px}
      @media(max-width:380px){section{padding:14px}}
    </style>
    <button type="button" id="toggle" aria-label="Chat with us on WhatsApp" aria-expanded="false" aria-controls="panel">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 23a13 13 0 1 1 5 5l-7 1.5z"/><path stroke="none" fill="currentColor" d="M11 8.7c-1 0-2.6 1.9-2.6 4 0 4.2 6.6 11 12.1 10.6 2.1-.2 3.5-2.1 3.1-3.6l-4.2-2.1c-.9-.2-1.6 2.2-2.5 2-2.1-.8-4.4-3.1-4.9-4.5-.2-.6 1.7-1.6 1.5-2.4l-1.4-3.6z"/></svg><span>×</span>
    </button>
    <section hidden id="panel" aria-label="WhatsApp enquiry">
      <h2>Chat with us on WhatsApp</h2>
      <small>Serandib Wedding Planning</small>
      <progress max="3" value="1"></progress>
      <form novalidate>
        <label>Your name<input autocomplete="name" maxlength="80" placeholder="Your name"></label>
        <label hidden>WhatsApp or contact number<input type="tel" autocomplete="tel" maxlength="24" placeholder="077 123 4567 or +94…"></label>
        <label hidden>Your message<textarea rows="3" maxlength="800" placeholder="How can we help?"></textarea></label>
        <div hidden id="services"></div>
        <p id="error" role="alert"></p>
        <p hidden id="notice">Continuing saves your name, number, message, selected services and any applied coupon with Serandib for follow-up. Tap Send in WhatsApp to deliver your message.</p>
        <footer><button hidden id="back" type="button">Back</button><button id="next">Next</button></footer>
      </form>
    </section>`;
  const $ = s => ui.querySelector(s);
  const controls = [...ui.querySelectorAll('form > label > input, form > label > textarea')];
  const picker = window.serandibServices($('#services'),true);
  const panel = $('#panel'), toggle = $('#toggle'), error = $('#error');
  // Keep the chat launcher out of the way of forms and quote editors.
  const protectedAreas = [...document.querySelectorAll('#venue-filters, .home-venue-form, #budget-planner, #consultation-form, #quote-tool, #quote-required')];
  const visibleAreas = new Set();
  const narrow = matchMedia('(max-width: 1024px)');
  function placeChat() {
    toggle.hidden = panel.hidden && narrow.matches && visibleAreas.size > 0;
  }
  if (protectedAreas.length) {
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) visibleAreas.add(entry.target);
          else visibleAreas.delete(entry.target);
        }
        placeChat();
      }, {rootMargin:'80px 0px'});
      protectedAreas.forEach(area => observer.observe(area));
    } else {
      protectedAreas.forEach(area => visibleAreas.add(area));
    }
    narrow.addEventListener('change', placeChat);
    placeChat();
  }
  let opener;
  let step = 0, last = '';
  function show(i) {
    step = i;
    controls.forEach((c,k) => c.parentElement.hidden = k !== i);
    $('progress').value = i + 1;
    $('#back').hidden = !i;
    $('#services').hidden = i !== 2;
    $('#notice').hidden = i !== 2;
    $('#next').textContent = i === 2 ? 'Open WhatsApp' : 'Next';
    error.textContent = '';
    controls[i].focus();
  }
  function openChat() {
    opener = document.activeElement;
    picker.update();
    panel.hidden = false;
    placeChat();
    toggle.setAttribute('aria-expanded','true');
    toggle.setAttribute('aria-label','Close WhatsApp chat');
    show(step);
  }
  function closeChat() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','Chat with us on WhatsApp');
    placeChat();
    if (toggle.hidden) opener?.focus({preventScroll:true});
    else toggle.focus();
  }
  let invitation = null;
  const customSelected = () => picker.selected().includes('Custom digital invitation');
  document.addEventListener('serandib-invitation', ({detail})=>{
    const previous = controls[2].value;
    const note = invitation && previous.startsWith(invitation.text) ? previous.slice(invitation.text.length).trim() : previous.trim();
    invitation = detail;
    controls[2].value = [detail.text,note].filter(Boolean).join('\n');
    picker.select('Custom digital invitation');
    step = 0;
    openChat();
  });
  $('#services').addEventListener('servicechange',()=>{
    if (!customSelected() && invitation) {
      if (controls[2].value.startsWith(invitation.text)) controls[2].value=controls[2].value.slice(invitation.text.length).trim();
      invitation = null;
    }
  });
  toggle.onclick = () => panel.hidden ? openChat() : closeChat();
  ui.addEventListener('keydown', e => { if (e.key === 'Escape') closeChat(); });
  $('#back').onclick = () => show(step - 1);
  $('form').onsubmit = e => {
    e.preventDefault();
    const [name, phone, original] = controls.map(c => c.value.trim());
    const digits = phone.replace(/[\s()-]/g,'');
    if (!controls[step].value.trim() || (step === 1 &&
        (!/^(?:0\d{9}|94\d{9}|\+[1-9]\d{7,14})$/.test(digits) ||
         /^(?:0|\+?94)0{9}$/.test(digits)))) {
      error.textContent = ['Enter your name.','Use a 10-digit local number or include + and your country code.','Enter your message.'][step];
      controls[step].focus();
      return;
    }
    if (step < 2) return show(step + 1);
    if (!picker.valid()) return;
    const services = picker.selected().join(', ');
    const code = picker.code;
    const message = [original, services && 'Services: ' + services,
      code && '*Coupon code: ' + code + '*', code && 'Discount applies to ' + picker.target + ' only.'].filter(Boolean).join('\n');
    if (!navigator.onLine) { error.textContent = 'Check your connection and try again.'; return; }
    const body = new URLSearchParams({
      'entry.1989784498': name,
      'entry.1359640738': phone,
      'entry.1681446491': original,
      'entry.1445007639': services,
      'entry.880652112': code,
      'entry.1183698198': picker.selected().filter(n=>n.endsWith(' digital invitation')).map(n=>n.split(' ')[0]).join(', '),
      'entry.929804791': customSelected() && invitation ? invitation.features : '',
      'entry.504174933': customSelected() && invitation ? invitation.budget : ''
    });
    const text = ['Hello Serandib Wedding Planning!', 'Name: ' + name, 'Contact: ' + phone, '', message].join('\n');
    if (last !== body.toString()) {
      last = body.toString();
      fetch('https://docs.google.com/forms/d/e/1FAIpQLScB0bx8WstvHxcuMTEOqIjZMXTIpu-Q0Z9X3ZwimqzxJJQc1Q/formResponse',
        {method:'POST', body, mode:'no-cors', credentials:'omit', keepalive:true, referrerPolicy:'no-referrer'})
        .catch(() => { last = ''; error.textContent = 'Could not save. You can still send in WhatsApp.'; });
    }
    window.open('https://wa.me/94707675485?text=' + encodeURIComponent(text),'_blank','noopener,noreferrer');
  };
  document.querySelectorAll('a[href="https://wa.me/94707675485"]').forEach(a =>
    a.addEventListener('click', e => { e.preventDefault(); openChat(); }));
})();

// Invitation collection. Use the same live price nodes as the original design tours.
(() => {
  const list = document.querySelector('.invitation-tiers');
  const tours = [...document.querySelectorAll('.invitation-tier')];
  const old = document.querySelector('.invitation-custom');
  const builder = document.querySelector('.custom-builder');
  if (!list || !old || !builder || tours.length !== 3 || !HTMLDialogElement.prototype.showModal) return;
  const items = [...builder.querySelectorAll('[name=features]')].map(i=>i.value);
  const minSource = builder.querySelector('[name=custom_budget]');
  const names = ['Essential','Signature','Luxury','Custom'];
  const prices = [...tours.map(t=>t.querySelector('.tier-price')),old.querySelector('strong')];
  const art = tours.map(t=>t.querySelector('img').getAttribute('src'));
  const host = document.createElement('div');
  host.id = 'invitation-collection';
  host.translate = false;
  list.before(host);
  const root = host.attachShadow({mode:'open'});
  const find = s=>root.querySelector(s);
  const all = s=>[...root.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const move = ()=>reduced.matches ? 'instant' : 'smooth';
  const english = ['A personalised design with botanical details, a photo gallery and WhatsApp RSVP.',
    'An editorial design in two languages, with day and evening themes.',
    'A cinematic invitation with seating details and a tailored guest experience.',
    'Choose the design, media, languages and guest features that suit your celebration.'];
  const sinhala = ['මල් රටා, ඡායාරූප සහ WhatsApp හරහා පැමිණීම තහවුරු කිරීම.',
    'භාෂා දෙකකින්, දිවා හා රාත්‍රී තේමා සහිත ඇරයුමක්.',
    'සිනමාත්මක ඇරයුමක් සමඟ අමුත්තන්ට ආසන විස්තර.',
    'ඔබට ගැළපෙන නිර්මාණය, භාෂා සහ විශේෂාංග ඔබම තෝරන්න.'];
  const ornament = '<div class="image art" aria-hidden="true"><svg viewBox="0 0 300 200" fill="none" stroke="currentColor" stroke-width=".9"><ellipse cx="150" cy="100" rx="61" ry="87"/><ellipse cx="150" cy="100" rx="66" ry="92"/><path d="M10 100H91M209 100H290M150 4l6 10-6 10-6-10ZM150 176l6 10-6 10-6-10Z"/><g id="sprig"><path d="M31 100Q80 96 74 48M36 100Q53 74 69 77Q61 96 36 100M54 91Q40 74 48 61Q59 74 54 91M73 65Q90 57 87 42Q74 48 73 65M72 50Q57 47 60 32Q74 37 72 50"/></g><use href="#sprig" transform="translate(300 200) rotate(180)"/></svg><i>S</i></div>';
  let dialog, form, saved = [], amount = '', language;
  function refresh() {
    all('.price').forEach((p,i)=>{
      const src=prices[i], del=src.querySelector('del'), sale=src.querySelector('ins');
      p.textContent='';
      if(del){ const strike=document.createElement('del');strike.textContent=del.textContent;p.append(strike); }
      p.append((sale||src).textContent.trim());
    });
    const min=Number(minSource.min)||10900;
    form.elements.budget.min=min;
    find('.minimum').textContent='LKR '+min.toLocaleString('en-LK');
  }
  function render() {
    const si = document.documentElement.lang.startsWith('si');
    if (language===si) return;
    language=si;
    const tr=(en,local)=>si?local:en;
    const labels=si?['ඔබටම ගැළපෙන නිර්මාණය','ඡායාරූප සහ වීඩියෝ','සජීවීකරණ','RSVP පෝරමය','අමුත්තන් කළමනාකරණය','ද්විභාෂා ඇරයුම']:items;
    root.innerHTML = `<style>*{box-sizing:border-box}
:host{display:block;color:#102f39;font:15px/1.5 system-ui,sans-serif;--gold:#89653e;--navy:#0c3442;--serif:"Instrument Serif",Georgia,serif}
.wrap{width:min(92%,1420px);margin:36px auto 60px}
header,.row{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{margin-bottom:22px;flex-wrap:wrap}
h2,h3,p{margin:0}
h2,h3{font:400 clamp(36px,3.6vw,57px)/1.06 var(--serif);letter-spacing:-.025em}
h3{font-size:39px}
.kicker{font-size:10px;letter-spacing:.2em;text-transform:uppercase;font-weight:600;color:var(--gold);margin-bottom:10px}
button,input{font:inherit;color:inherit}
button{cursor:pointer;border:0;background:none;padding:0}
button:focus-visible,input:focus-visible{outline:3px solid #388399;outline-offset:3px}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
article{display:flex;flex-direction:column;background:#fffefa;border:1px solid #ddd9cd;border-radius:16px;overflow:hidden;box-shadow:0 8px 22px #152e3408}
.image{height:clamp(155px,15vw,224px);overflow:hidden;background:#f1ece3}
img{width:100%;height:100%;object-fit:cover;object-position:center 42%;display:block;transition:transform .55s}
article:hover img{transform:scale(1.04)}
.body{display:flex;flex-direction:column;flex:1;padding:clamp(16px,1.55vw,25px)}
.copy{font-size:14px;line-height:1.55;margin:12px 0 18px;color:#465c61}
.price{margin-top:auto;font-weight:600;font-size:15px;line-height:1.55}
del{display:block;font-weight:400;color:#687b80;font-size:13px}
.action{padding:13px 15px;display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;border:1px solid #acbab7;border-radius:28px;font-weight:600;font-size:14px;min-height:48px;transition:background .2s,color .2s}
.action:after{content:'↗';font:19px/1 system-ui}
article .action{margin-top:18px}
.action:hover,.primary{background:var(--navy);color:white}
.bespoke{border-color:#bba077;background:#fffbf2}
.art{background:#0e3541;display:grid;place-items:center;position:relative;color:#f6dca5;overflow:hidden}
.art svg{height:95%;max-width:100%;position:absolute}
.art i{font:italic 76px var(--serif);padding-right:8px}
.nav{display:none;gap:8px}
.nav button,.close{border-radius:50%;width:42px;height:42px;background:#fffcf6;border:1px solid #d9d5ca;font-size:20px}
dialog{padding:0;max-width:none;width:min(620px,94vw);max-height:92dvh;border:1px solid #d6c299;background:#fffdf8;color:#102f39;border-radius:22px;overscroll-behavior:contain;box-shadow:0 20px 100px #03192150;margin:auto}
dialog[open]{animation:rise .28s ease-out}
dialog::backdrop{background:#061c26a6;backdrop-filter:blur(5px)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
form{padding:clamp(18px,4vw,36px)}
.close{flex:none;align-self:start}
.intro{font-size:14px;margin:12px 0 20px;color:#405b60}
fieldset{border:0;padding:0;margin:0 0 16px;min-width:0}
legend,.budget{display:block;font-size:14px;font-weight:600;padding:0;margin-bottom:9px}
.options,.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.options label{display:flex;align-items:center;padding:13px 10px;gap:9px;font-size:14px;background:white;border:1px solid #dad9cf;border-radius:10px;cursor:pointer}
.options label:has(:checked){border-color:#987740;background:#fbf1dc}
input[type=checkbox]{width:18px;height:18px;margin:0;accent-color:var(--navy);flex:none}
input[type=number]{width:100%;padding:12px;border:1px solid #cbc9bf;border-radius:10px;background:white;font-size:16px;font-weight:400;margin-top:7px}
.summary{padding:14px 16px;margin:16px 0;border-radius:12px;background:#eef3f1;font-size:14px;overflow-wrap:anywhere}
.summary b{display:block;margin-bottom:4px}
.note{font-size:13px;color:#456068;margin-top:12px}
.error{color:#973923;font-size:14px;margin-bottom:8px}
@media(max-width:1020px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.image{height:210px}}
@media(max-width:680px){.wrap{margin:26px auto 32px}.nav{display:flex}.grid{display:flex;overflow:auto;padding:2px 0 12px;scroll-snap-type:x mandatory;scrollbar-width:thin;scrollbar-color:#bda47c #f0ebe1}.grid article{flex:0 0 88%;scroll-snap-align:start}.image{height:176px}.body{padding:19px}h2{font-size:34px}.actions{grid-template-columns:1fr}.options{gap:7px}.options label{font-size:13px;padding:11px 7px;gap:6px}.nav button{width:38px;height:38px}.copy{margin-bottom:12px}dialog h2{font-size:32px}}
@media(max-width:360px){.options{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>
      <section class="wrap" aria-labelledby="collection-heading">
        <header><div><p class="kicker">Serandib / ${tr('The collection','ඇරයුම් එකතුව')}</p><h2 id="collection-heading">${tr('Choose your invitation','ඔබේ ඇරයුම තෝරන්න')}</h2></div>
          <div class="nav"><button aria-label="${tr('Previous package','පෙර පැකේජය')}">←</button><button aria-label="${tr('Next package','ඊළඟ පැකේජය')}">→</button></div>
        </header>
        <div class="grid">${names.map((name,i)=>`<article class="${i===3?'bespoke':''}">
          ${i===3?ornament:'<div class="image"><img alt="" src="'+art[i]+'"></div>'}
          <div class="body"><p class="kicker">0${i+1} &nbsp; / &nbsp; ${(si?['සරල','ආදරණීය','සිනමාත්මක','ඔබ වෙනුවෙන්ම']:['Botanical','Editorial','Cinematic','Made for you'])[i]}</p>
          <h3>${name}</h3><p class="copy">${(si?sinhala:english)[i]}</p>
          <div class="price"></div><button class="action ${i===3?'primary':''}" ${i===3?'aria-haspopup="dialog"':''}>${i===3?tr('Build my invitation','මගේ ඇරයුම සකසන්න'):tr('Explore '+name,name+' බලන්න')}</button></div></article>`).join('')}</div>
      </section>
      <dialog aria-labelledby="build-title" aria-describedby="about">
       <form><div class="row"><div><p class="kicker">04 &nbsp; / &nbsp; Custom</p>
        <h2 id="build-title">${tr('Make it yours','ඔබේ ඇරයුම සකසන්න')}</h2></div>
        <button class="close" type="button" aria-label="${tr('Close','වසන්න')}">×</button></div>
        <p id="about" class="intro">${tr('From','ආරම්භක මිල')} <b class="minimum"></b>. ${tr('Serandib will send a separate quotation based on your choices.','ඔබේ තේරීම් අනුව Serandib වෙතින් වෙනම මිල ගණන් ලබා දෙයි.')}</p>
        <fieldset><legend>${tr('What would you like to include?','ඇතුළත් කළ යුතු දේ තෝරන්න')}</legend><div class="options">
         ${labels.map((n,i)=>`<label><input type="checkbox" value="${i}" ${saved.includes(i)?'checked':''}>${n}</label>`).join('')}</div></fieldset>
        <label class="budget">${tr('Preferred budget (LKR, optional)','ඔබේ අයවැය (රු., අත්‍යවශ්‍ය නැත)')}<input type="number" name="budget" inputmode="numeric" max="100000000" step="1" placeholder="35000"></label>
        <div class="summary" role="status"><b>${tr('Your invitation brief','ඔබේ තේරීම්')}</b><span></span></div>
        <p class="error" role="alert"></p>
        <div class="actions"><button class="action primary" value="web">${tr('Website enquiry','වෙබ් අඩවියෙන් විමසන්න')}</button><button class="action" value="wa">${tr('Continue on WhatsApp','WhatsApp හරහා විමසන්න')}</button></div>
        <p class="note">${tr('Review your message before sending.','යැවීමට පෙර ඔබේ පණිවිඩය බලන්න.')}</p>
       </form>
      </dialog>`;
    dialog=find('dialog');form=find('form');form.elements.budget.value=amount;
    refresh();
    all('.nav button').forEach((b,i)=>b.onclick=()=>find('.grid').scrollBy({left:(i?1:-1)*(find('article').offsetWidth+16),behavior:move()}));
    all('article button').forEach((b,i)=>b.onclick=()=>{
      if(i===3){refresh(); dialog.showModal();dialog.scrollTop=0;return;}
      const t=tours[i];t.style.scrollMarginTop='95px';t.tabIndex=-1;t.focus({preventScroll:true});t.scrollIntoView({behavior:move(),block:'start'});
    });
    find('.close').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
    function summary(){
      saved=all('input:checked').map(i=>Number(i.value));amount=form.elements.budget.value;
      find('.error').textContent='';
      find('.summary span').textContent=(saved.map(i=>labels[i]).join(' · ')||tr('Select one or more features.','අවම වශයෙන් එක් අංගයක් තෝරන්න.'))+
        (amount?' — '+tr('Budget: LKR ','අයවැය රු. ')+Number(amount).toLocaleString('en-LK'):'');
    }
    form.oninput=summary;summary();
    form.onsubmit=e=>{
      e.preventDefault();summary();refresh();
      if(!saved.length){find('.error').textContent=tr('Choose a feature to continue.','ඉදිරියට යාමට අංගයක් තෝරන්න.');find('input').focus();return;}
      if(!form.reportValidity())return;
      const features=saved.map(i=>items[i]).join(', ');
      const text=tr('Custom invitation: ','මගේ ඇරයුම සඳහා: ')+saved.map(i=>labels[i]).join(', ')+
        (amount?tr('. Preferred budget: LKR ','. අයවැය රු. ')+Number(amount).toLocaleString('en-LK'):'')+
        tr('. Please send a quotation.','. කරුණාකර මිල ගණන් එවන්න.');
      if(e.submitter?.value==='wa'){
        dialog.close();
        document.dispatchEvent(new CustomEvent('serandib-invitation',{detail:{text,features,budget:amount}}));
      }else{
        const url=new URL('consultation.html',location.href);
        url.search=new URLSearchParams({service:'Custom digital invitation',brief:text,features,budget:amount});
        location.assign(url);
      }
    };
  }
  render();
  [old,builder].forEach(node=>{node.hidden=true;node.style.setProperty('display','none','important')});
  const pricesChanged=new MutationObserver(refresh);
  prices.forEach(p=>pricesChanged.observe(p,{childList:true,subtree:true,characterData:true}));
  pricesChanged.observe(minSource,{attributes:true,attributeFilter:['min']});
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
;/* Serandib seasonal palette and offer lighting, Sri Lanka time */
(()=>{
const dateSL=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Colombo',month:'2-digit',day:'2-digit'});
function seasonAt(d){
 const [day,month]=dateSL.format(d).split('/').map(Number),v=month*100+day;
 return v>=1227||v<=115?'year':v>=1201?'christmas':v>=315&&v<=430?'avurudu':'original';
}
const root=document.documentElement;
const themeStyle=document.createElement('style');
themeStyle.textContent=`:root{--sw-deep:#052e3e;--sw-light:#0d495b;--sw-gold:#eed7ac;--sw-tone:#fff9ef;--sw-spot:0%;--sw-title:"Serandib Seasonal","Instrument Serif",Georgia,serif}
:root[data-season=christmas]{--sw-deep:#041f1b;--sw-light:#10463a;--sw-gold:#edc88c;--sw-tone:#fff9ef}
:root[data-season=year]{--sw-deep:#080e22;--sw-light:#243657;--sw-gold:#f4d39c;--sw-tone:#f9f7f3;--sw-spot:50%}
:root[data-season=avurudu]{--sw-deep:#40131c;--sw-light:#89341f;--sw-gold:#ffcd76;--sw-tone:#fff4d9;--sw-spot:100%}
html[data-season]:not([data-season=original]) body>header{background:var(--sw-tone);color:var(--sw-deep);border-bottom:1px solid var(--sw-gold)}
html[data-season]:not([data-season=original]) body.maison-edition :is(header .nav-cta,footer,.booking-line){background:var(--sw-deep);color:var(--sw-tone)}
html[data-season]:not([data-season=original]) :is(.primary-button,.button-primary){background:var(--sw-deep);color:var(--sw-tone)}
#editions:not([hidden]){display:block;isolation:isolate;position:relative;overflow:hidden;background:radial-gradient(ellipse at 24% 37%,var(--sw-light),transparent 57%),var(--sw-deep);padding:0;margin:0;color:#fff8eb;font:15px Arial,sans-serif}
#editions *{box-sizing:border-box}
.ser-sky{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ser-stage{display:grid;max-width:1470px;margin:auto}
#editions .edition-card{grid-area:1/1;display:grid;grid-template-columns:46% 54%;align-items:center;opacity:0;transition:opacity .58s;background:none;padding:42px 5% 68px;gap:0;min-height:0;pointer-events:none}
#editions .shown{opacity:1;pointer-events:auto}
.ser-frame{position:relative;margin:auto;width:min(82%,445px);aspect-ratio:.765;border-radius:50% 50% 6px 6px/39% 39% 6px 6px;box-shadow:0 25px 65px #0006}
.ser-frame:before,.ser-frame:after{content:"";position:absolute;inset:-10px;border-radius:inherit;border:1px solid var(--sw-gold);opacity:.75;pointer-events:none}
.ser-frame:after{inset:-17px;opacity:.23}
#editions .edition-photo{display:block;width:100%;height:100%;position:absolute;inset:0;object-fit:cover!important;object-position:50% 43%!important;border-radius:inherit;max-height:none;transition:filter 1s}
#editions .edition-copy{padding:0 2%;text-align:center;display:flex;flex-direction:column;align-items:center;gap:0;color:inherit;max-width:100%;min-width:0;overflow-wrap:anywhere}
#editions .edition-copy>*{margin:0;color:inherit}
#editions .edition-label{font:600 11px Arial;letter-spacing:.23em;color:var(--sw-gold);line-height:1.6}
#editions .edition-label:before{content:"✧";display:block;font:36px Georgia;margin-bottom:10px}
[data-season=christmas] #editions .edition-label:before{content:"❄"}
[data-season=avurudu] #editions .edition-label:before{content:"☼"}
#editions .edition-copy h2{font:italic 400 clamp(90px,10vw,154px)/1.02 var(--sw-title);letter-spacing:-.06em;padding:0 .12em .05em 0;background:linear-gradient(110deg,var(--sw-gold) 25%,#fff8dd 47%,var(--sw-gold) 65%);background-size:240%;-webkit-background-clip:text;background-clip:text;color:transparent}
#editions .edition-copy h3{font:400 clamp(30px,3vw,49px)/1.04 var(--sw-title);letter-spacing:-.035em;text-wrap:balance;max-width:95%}
#editions .edition-copy p{font:14px/1.6 Arial;color:#fff7eacd;max-width:420px;text-wrap:balance;margin:16px auto 0}
#editions .edition-copy small{font:11px/1.6 Arial;letter-spacing:.06em;margin-top:22px}
#editions .edition-time{font:24px/1.6 Georgia;font-variant-numeric:tabular-nums;white-space:pre;letter-spacing:.05em;color:var(--sw-gold)}
#editions .edition-link{display:inline-block;font:600 13px Arial;background:var(--sw-tone);color:var(--sw-deep);border-radius:40px;padding:17px 26px;text-decoration:none;margin-top:20px;transition:background .3s}
#editions .edition-link:hover{background:var(--sw-gold)}
.ser-rail{display:flex;align-items:center;justify-content:center;gap:18px;margin:-52px auto 8px;position:relative;z-index:3;flex-wrap:wrap}
#editions .ser-rail button{font:11px Arial;letter-spacing:.14em;text-transform:uppercase;background:none;border:none;color:#fff9ebbe;position:relative;cursor:pointer;padding:10px 3px 14px;min-height:42px;border-radius:0}
#editions .ser-rail button[aria-pressed=true]{color:var(--sw-gold)}
.ser-tab:before,.ser-tab:after{content:"";position:absolute;inset:auto 0 6px;height:1px;background:#ffffff40}
.ser-tab:after{transform-origin:left;background:var(--sw-gold);transform:scaleX(0)}
.ser-tab[aria-pressed=true]:after{transform:scaleX(var(--sw-progress,0));transition:transform .08s linear}
#editions .ser-rail .ser-hold{font-size:10px;letter-spacing:.08em;text-transform:none;text-decoration:underline;text-underline-offset:4px}
@keyframes unveil{from{opacity:0;transform:translateY(15px);filter:blur(5px)}}
@keyframes glint{to{background-position:100%}}
@keyframes reveal{from{clip-path:inset(0 85% 0 0)}to{clip-path:inset(0)}}
@media(prefers-reduced-motion:no-preference){
html:not([data-motion=off]) #editions .shown .edition-copy>*{animation:unveil .72s both}
html:not([data-motion=off]) #editions .shown .edition-copy h2{animation:unveil .65s .1s both,glint 2.8s .6s both}
html:not([data-motion=off]) #editions .shown .edition-copy :nth-child(n+3){animation-delay:.22s}
html:not([data-motion=off]) #editions .shown .edition-photo{animation:reveal .85s cubic-bezier(.2,.76,.24,1) both}
}
@media(max-width:740px){
#editions .edition-card{grid-template-columns:100%;grid-template-rows:auto 1fr;padding:28px 13px 65px;gap:25px}
.ser-frame{width:min(76%,310px);aspect-ratio:1.07}
.ser-frame:before{inset:-6px}.ser-frame:after{inset:-11px}
#editions .edition-label:before{display:none}
#editions .edition-label{font-size:10px}
#editions .edition-copy h2{font-size:80px}
#editions .edition-copy h3{font-size:30px}
#editions .edition-copy p{font-size:13px;margin-top:11px}
#editions .edition-copy small{margin-top:13px}
#editions .edition-link{margin-top:10px}
.ser-rail{gap:10px}
}
@media(prefers-reduced-motion:reduce){#editions *{animation:none!important;transition:none!important}}
@supports not (aspect-ratio:1){
.ser-frame:empty{height:400px}.ser-frame{height:min(47vw,580px)}
.ser-rail button{margin:0 9px}
@media(max-width:740px){.ser-frame{height:min(64vw,290px)}}
}
#editions .edition-copy h2{padding-bottom:.11em}
#editions .edition-card:not(.shown){visibility:hidden;transition:opacity .58s,visibility 0s .58s}
.ser-sky{top:0;left:0}
.ser-frame:before{top:-10px;right:-10px;bottom:-10px;left:-10px}
.ser-frame:after{top:-17px;right:-17px;bottom:-17px;left:-17px}
.ser-tab:before,.ser-tab:after{bottom:6px;left:0;right:0}
.ser-frame{isolation:isolate}
#editions .edition-label:before{font-family:Georgia,serif;content:"✧";color:var(--sw-gold)}
[data-season=christmas] #editions .edition-label:before{content:"❄︎"}
@media(max-width:740px){.ser-frame:after{top:-12px;right:-12px;bottom:-12px;left:-12px}}

html[data-season]:not([data-season=original]) body.maison-edition>header{background:var(--sw-tone)!important;box-shadow:inset 0 -2px var(--sw-gold)}
html[data-season]:not([data-season=original]) body.maison-edition>header .nav-cta{background:var(--sw-deep)!important;color:var(--sw-tone)!important}
html[data-season]:not([data-season=original]) body.maison-edition .booking-line{background:linear-gradient(100deg,var(--sw-deep),var(--sw-light),var(--sw-deep));color:var(--sw-tone)}
html[data-season]:not([data-season=original]) body.maison-edition .booking-line a{color:var(--sw-gold)}
html[data-season]:not([data-season=original]) body.maison-edition footer{background:var(--sw-deep);color:var(--sw-tone)}
html[data-season]:not([data-season=original]) body.maison-edition footer a{color:var(--sw-tone)}
#editions .ser-frame .edition-photo{height:100%;width:100%;aspect-ratio:auto}
#editions .ser-rail{padding:0 12px}
#editions .ser-rail button[hidden]{display:none!important}
#editions .edition-copy{grid-column:auto}
#editions .edition-copy h2,#editions .edition-copy h3{margin:0}
#editions .edition-copy .edition-time{word-spacing:normal}
#editions .ser-frame{min-width:0}
#editions .edition-copy .edition-link{position:relative;z-index:1}
#editions .ser-stage{position:relative}
@media(max-width:420px){#editions .ser-rail{column-gap:9px}#editions .ser-rail button{font-size:10px;letter-spacing:.07em}}
@media(forced-colors:active){#editions .edition-copy h2{color:CanvasText}}
`;
document.head.append(themeStyle);
function refresh(){const next=seasonAt(new Date());if(root.dataset.season!==next)root.dataset.season=next}
refresh();setInterval(refresh,1000);document.addEventListener('visibilitychange',refresh);

function fx(){
 const host=document.getElementById('editions');if(!host)return;
 const canvas=document.createElement('canvas');canvas.className='ser-sky';canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const particles=Array.from({length:46},(_,i)=>[Math.random(),Math.random(),Math.random(),i]);
 let lastKey='',last=0,w,h,scale,visible=true;
 if(window.IntersectionObserver)new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(host);
 function render(now){
 requestAnimationFrame(render);
 if(!visible||host.hidden||now-last<33)return;
 if(!canvas.isConnected)host.append(canvas);
 const theme=root.dataset.season;
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches||root.dataset.motion==='off';
 const t=still?2.4:now/1000;
 if(w!==host.clientWidth||h!==host.clientHeight){
 w=host.clientWidth;h=host.clientHeight;scale=Math.min(devicePixelRatio,1.6);
 canvas.width=w*scale;canvas.height=h*scale;ctx.scale(scale,scale)}
 const key=[theme,still,w,h].join('/');
 if(lastKey===key&&(still||theme==='original'))return;
 lastKey=key;ctx.clearRect(0,0,w,h);last=now;
 if(theme==='original')return;
 if(theme==='year')for(const [x,y,delay] of [[.95,.17,0],[.54,.08,2],[.96,.84,4]]){
 const q=((t+delay)%6)/3.8;if(q>1)continue;
 const r=Math.min(w*.17,220)*(1-(1-q)**3);
 ctx.save();ctx.translate(w*x,h*y);ctx.strokeStyle='#ffe3a3';
 for(let i=0;i<100;i++){const a=i*2.4,k=.5+.5*Math.sin(53*i)**2;
 const point=u=>[Math.cos(a)*u*k,Math.sin(a)*u*k+q*q*65];
 ctx.globalAlpha=(1-q)*(.45+.4*Math.cos(i+t*7));ctx.beginPath();ctx.moveTo(...point(r));ctx.lineTo(...point(r*(.75+q*.23)));ctx.stroke()}
 ctx.restore()}
 for(const [u,v,s,i] of particles){
 const x=u*w+Math.sin(t*.5+i)*14,y=((v+t*(s+.35)*.042)%1)*(h+48)-24;
 if(w>720?x>w*.55&&x<w*.95&&y>h*.14&&y<h*.88:y>h*.43&&x>w*.08&&x<w*.92)continue;
 ctx.save();ctx.translate(x,y);ctx.globalAlpha=.14+.53*(.5+.5*Math.sin(t*1.7+i));ctx.rotate(i+t*.48);ctx.fillStyle='#ffe2a4';
 if(theme==='avurudu'&&i%2){ctx.fillStyle=i%3?'#ff7639':'#ffc261';ctx.scale(1,.45+.35*Math.cos(t+i));ctx.beginPath();ctx.moveTo(-9,0);ctx.bezierCurveTo(-1,-9,12,-4,10,1);ctx.quadraticCurveTo(4,7,-9,0);ctx.fill()}
 else if(theme==='christmas'&&i%4===0){ctx.strokeStyle='#fff3ce';ctx.lineWidth=.7;for(let j=0;j<6;j++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,6);ctx.moveTo(-2,3);ctx.lineTo(0,5);ctx.lineTo(2,3);ctx.stroke()}}
 else{ctx.beginPath();ctx.arc(0,0,s*2+.4,0,7);ctx.fill()}ctx.restore()}
 }
 requestAnimationFrame(render)
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fx):fx()
})();
