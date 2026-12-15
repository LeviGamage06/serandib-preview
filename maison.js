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

/* Shared by consultation and the WhatsApp panel. Only the public code list
   is requested. Customer input never goes to the spreadsheet. */
(() => {
  let pending;
  function activeCodes() {
    if (pending) return pending;
    pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const callback = 'serandibCoupons' + Date.now();
      const finish = codes => {
        clearTimeout(timer);
        script.remove();
        delete window[callback];
        if (codes) resolve(codes);
        else reject(new Error('Coupon list unavailable'));
      };
      const timer = setTimeout(() => finish(), 9000);
      window[callback] = result => {
        const table = result?.table;
        if (result?.status !== 'ok' || table?.cols?.[0]?.label !== 'Coupon code' ||
            table.cols[1]?.label !== 'Status') return finish();
        const codes = new Set();
        for (const {c} of table.rows) {
          if (String(c[1]?.v).trim().toUpperCase() === 'ON')
            codes.add(String(c[0]?.f ?? c[0]?.v ?? '').trim());
        }
        finish(codes);
      };
      script.onerror = () => finish();
      script.referrerPolicy = 'no-referrer';
      script.src = 'https://docs.google.com/spreadsheets/d/1x13lRS9uviFvbHqYbvgcQex_rnBZ6vsebuLo6SKLpTg/gviz/tq?gid=2134105916&headers=1&range=A:B&tqx=responseHandler:' + callback;
      document.head.append(script);
    }).finally(() => { pending = null; });
    return pending;
  }

  window.serandibCoupon = (box, bridalChoice) => {
    box.innerHTML = `
      <label>Bridal dressing coupon code (optional)
        <input name="coupon_code" type="text" autocomplete="off" spellcheck="false"
          autocapitalize="characters" placeholder="Enter coupon code" aria-describedby="coupon-note">
      </label>
      <div id="coupon-note" role="status" aria-live="polite" style="font:500 14px/1.5 system-ui;text-transform:none;letter-spacing:normal;margin:4px 0 12px"></div>`;
    const field = box.querySelector('input'), note = box.querySelector('#coupon-note');
    let timer, revision = 0, accepted = '', checked = '', busy = false, until = 0;
    function display(text, good = false) {
      note.style.color = good ? '#086249' : '#983921';
      note.textContent = text;
      field.setAttribute('aria-invalid', String(Boolean(text && !good && !busy)));
    }
    function reset() {
      clearTimeout(timer);
      revision++;
      checked = accepted = '';
      busy = false;
      display('');
    }
    async function check() {
      const code = field.value.trim();
      if (busy && checked === code) return;
      reset();
      if (!code) return;
      checked = code;
      const ticket = revision;
      busy = true;
      display('Checking coupon…');
      try {
        const list = await activeCodes();
        if (ticket !== revision || code !== field.value.trim()) return;
        busy = false;
        if (!list.has(code)) return display('Invalid coupon code. Check the code or clear it to continue.');
        accepted = code;
        until = Date.now() + 60000;
        display('Congratulations! Your discount has been applied to bridal dressing only. Serandib will contact you with more details after you send your enquiry.', true);
      } catch {
        if (ticket !== revision) return;
        busy = false;
        display('Unable to check this code. Press Enter to retry or clear it to continue.');
      }
    }
    field.addEventListener('input', () => {
      reset();
      if (field.value.trim()) timer = setTimeout(check, 350);
    });
    field.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        check();
      }
    });
    const service = bridalChoice || field.form?.elements.service;
    function syncEligibility() {
      const eligible = bridalChoice ? bridalChoice.checked : service?.value === 'Bridal dressing';
      field.disabled = !eligible;
      box.hidden = !eligible;
      box.style.display = eligible ? '' : 'none';
      if (!eligible) {
        field.value = '';
        reset();
      }
      return eligible;
    }
    service?.addEventListener('change', syncEligibility);
    window.addEventListener('pageshow', syncEligibility);
    field.form?.addEventListener('reset', () => {
      reset();
      queueMicrotask(syncEligibility);
    });
    syncEligibility();
    return () => {
      if (!syncEligibility()) return true;
      const code = field.value.trim();
      if (!code || (accepted === code && Date.now() < until)) {
        field.value = code;
        return true;
      }
      field.focus();
      if (checked !== code || accepted || !busy && !note.textContent.startsWith('Invalid')) check();
      return false;
    };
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
      :host{all:initial;position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483000;font:15px/1.45 system-ui,sans-serif;color:#102e30}
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      button,a{cursor:pointer;font:inherit}
      button{border:0;background:none;color:inherit}
      #toggle{display:grid;place-items:center;border-radius:50%;background:#18bd60;color:white;width:56px;height:56px;box-shadow:0 5px 20px #102e3033}
      #toggle[aria-expanded=true] svg,#toggle[aria-expanded=false] span{display:none}
      #toggle span{font-size:29px}
      section{position:absolute;bottom:68px;right:0;width:min(336px,calc(100vw - 32px));max-height:calc(100dvh - 108px);overflow:auto;background:white;border:1px solid #dfe7e4;border-radius:18px;box-shadow:0 10px 42px #102e3029;padding:20px}
      h2{font-size:18px;margin:0 0 3px;font-weight:650}
      small,p{display:block;color:#516465;font-size:13px;margin:0 0 14px}
      progress{display:block;width:100%;height:6px;accent-color:#09865c;margin:14px 0}
      label{font-weight:600;display:block}
      input,textarea{font:400 16px/1.4 system-ui;width:100%;padding:12px;margin:7px 0 13px;border:1px solid #adbfba;border-radius:10px;color:#112e30;resize:vertical}
      :focus-visible{outline:2px solid #087c66;outline-offset:2px}
      footer{display:flex;gap:8px}
      #next,a{background:#087459;color:white;border-radius:24px;flex:1;text-align:center;text-decoration:none;font-weight:600;padding:12px 8px}
      #services{border:0;padding:0;margin:0 0 12px;min-width:0}
      #services legend{padding:0;font-weight:650;margin-bottom:6px}
      #services > label{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:450;min-height:38px;cursor:pointer}
      #services > label > input[type="checkbox"]{width:18px;height:18px;padding:0;margin:0;flex:none;accent-color:#087459}
      #coupon label{display:block;font-size:14px;font-weight:600}
      #coupon input{display:block;width:100%;min-height:46px;margin:7px 0 0}
      #coupon input[aria-invalid="true"]{border-color:#983921}
      #error{color:#a03125;margin-bottom:9px}
      #error:empty{display:none}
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
        <fieldset hidden id="services">
          <legend>How can we help?</legend>
          <small style="margin-bottom:4px">Select all that apply. Coupons are for bridal dressing only.</small>
          <label><input type="checkbox" id="bridal" value="Bridal dressing">Bridal dressing</label>
          <label><input type="checkbox" value="Essential digital invitation">Essential digital invitation</label>
          <label><input type="checkbox" value="Signature digital invitation">Signature digital invitation</label>
          <label><input type="checkbox" value="Luxury digital invitation">Luxury digital invitation</label>
          <label><input type="checkbox" value="Custom digital invitation">Custom digital invitation</label>
          <div id="coupon" hidden style="margin-top:10px"></div>
        </fieldset>
        <p id="error" role="alert"></p>
        <p hidden id="notice">Continuing saves your name, number, message, selected services and any applied coupon with Serandib for follow-up. Tap Send in WhatsApp to deliver your message.</p>
        <footer><button hidden id="back" type="button">Back</button><button id="next">Next</button></footer>
      </form>
    </section>`;
  const $ = s => ui.querySelector(s);
  const controls = [...ui.querySelectorAll('form > label > input, form > label > textarea')];
  const couponReady = window.serandibCoupon($('#coupon'), $('#bridal'));
  const panel = $('#panel'), toggle = $('#toggle'), error = $('#error');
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
    panel.hidden = false;
    toggle.setAttribute('aria-expanded','true');
    toggle.setAttribute('aria-label','Close WhatsApp chat');
    show(step);
  }
  function closeChat() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','Chat with us on WhatsApp');
    toggle.focus();
  }
  toggle.onclick = () => panel.hidden ? openChat() : closeChat();
  ui.addEventListener('keydown', e => { if (e.key === 'Escape') closeChat(); });
  $('#back').onclick = () => show(step - 1);
  $('form').onsubmit = e => {
    e.preventDefault();
    const [name, phone, original] = controls.map(c => c.value.trim());
    const digits = phone.replace(/[\s()-]/g,'');
    if (!controls[step].value.trim() || (step === 1 &&
        !/^(?:0\d{9}|94\d{9}|\+[1-9]\d{7,14})$/.test(digits))) {
      error.textContent = ['Enter your name.','Use a 10-digit local number or include + and your country code.','Enter your message.'][step];
      controls[step].focus();
      return;
    }
    if (step < 2) return show(step + 1);
    if (!couponReady()) return;
    const services = [...ui.querySelectorAll('#services input:checked')].map(c => c.value).join(', ');
    const code = $('#bridal').checked ? $('#coupon input').value : '';
    const message = [original, services && 'Services: ' + services,
      code && 'Coupon code (bridal dressing only): ' + code].filter(Boolean).join('\n');
    if (!navigator.onLine) { error.textContent = 'Check your connection and try again.'; return; }
    const body = new URLSearchParams({
      'entry.1989784498': name,
      'entry.1359640738': phone,
      'entry.1681446491': original,
      'entry.1445007639': services,
      'entry.880652112': code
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
