window.addEventListener('hashchange', () => location.reload());
(() => {
  'use strict';
  const form = document.getElementById('consultation-form');
  const status = document.getElementById('consultation-status');
  const sendButton = form.querySelector('[type="submit"]');
  const params = new URLSearchParams(location.search);
  let picker;
  let draftChannel = '';
  let originalDraft = '';
  function clearDraft() {
    if (!draftChannel) return;
    draftChannel = originalDraft = '';
    status.textContent = 'Your details changed. Prepare a new draft before sending.';
  }
  // Field edits and changes inside the service picker's shadow tree must expire both links.
  form.addEventListener('input', clearDraft);
  form.addEventListener('change', clearDraft);
  form.addEventListener('reset', clearDraft);
  const guests = form.elements.guests;
  const guestField = guests.parentElement;
  function syncGuests() {
    const services = picker ? picker.selected() : [form.elements.service.value];
    const bridalOnly = services.length === 1 && services[0] === 'Bridal dressing';
    guests.disabled = bridalOnly;
    if (!guestField) return;
    guestField.hidden = bridalOnly;
    guestField.style.display = bridalOnly ? 'none' : '';
  }
  form.addEventListener('change', syncGuests);
  window.addEventListener('pageshow', syncGuests);
  function mountServices(){
    const original=form.elements.service;
    if(picker||!original||!window.serandibServices)return;
    const row=document.createElement('div');
    const label=original.closest('label');
    label.before(row);
    picker=window.serandibServices(row,false,params.get('service')||original.value);
    row.addEventListener('servicechange', () => {
      syncGuests();clearDraft();
      const whatsapp=document.getElementById('whatsapp-draft');
      whatsapp.type=picker.golden?'submit':'button';
      whatsapp.textContent=picker.golden?'Record & continue to WhatsApp':'Prepare WhatsApp message';
      document.getElementById('email-draft').hidden=!!picker.golden;
      const tip=whatsapp.closest('.alternate-contact')?.querySelector('p');
      if(tip)tip.hidden=!!picker.golden;
    });
    // Recheck when the live service list replaces the checkboxes.
    new MutationObserver(syncGuests).observe(row, {childList:true, subtree:true});
    syncGuests();
    original.required=false;original.disabled=true;
    label.hidden=true;label.style.display='none';
    const notice=form.querySelector('.notice');
    if(notice)notice.textContent='Choose one or more services. Enter your coupon or Golden Pass code below. For a Golden Pass, use your registered WhatsApp number. We’ll contact you using the details below.';
  }
  if (form.elements.vision) {
    mountServices();
    window.addEventListener('DOMContentLoaded',mountServices,{once:true});
  }
  const details=()=>{
    syncGuests();
    const b=Object.fromEntries(new FormData(form));
    b.services=picker?picker.selected():[b.service].filter(Boolean);
    b.service=b.services.join(', ');
    b.coupon_code=picker?.code||'';
    return b;
  };
  const consentText = form.elements.consent?.closest('label')?.querySelector('span');
  if (consentText?.firstChild?.nodeType === 3) {
    consentText.firstChild.textContent = 'I agree to share my details with Serandib for follow-up. My enquiry will be recorded privately and emailed to Serandib. ';
  }
  function postEnquiry(channel) {
    if (!form.elements.consent?.checked || form.elements._honey.value) throw Error('Consent required');
    const b = details();
    const message = [b.vision, b.shortlisted_venues, b.shortlist_link].filter(Boolean).join('\n');
    const custom = b.services.includes('Custom digital invitation');
    const allowed = ['Personalised design','Photo & video','Animations','RSVP form','Guest management','Bilingual invitation'];
    const chosen = (params.get('features') || '').split(', ');
    const budget = params.get('budget') || '';
    if(picker.golden){
      const note=['Names: '+b.names,b.email&&'Email: '+b.email,b.guests&&'Guests: '+b.guests,
        custom&&allowed.filter(f=>chosen.includes(f)).join(', '),
        custom&&/^\d{1,9}$/.test(budget)&&'Budget (LKR): '+budget,message].filter(Boolean).join(' · ');
      return picker.sendPass(channel,note);
    }
    const payload = new URLSearchParams({
      'entry.427814898': b.services.filter(n=>n.endsWith(' digital invitation')).map(n=>n.split(' ')[0]).join(', '),
      'entry.227290243': custom ? allowed.filter(f=>chosen.includes(f)).join(', ') : '',
      'entry.531066937': custom && /^\d{1,9}$/.test(budget) ? budget : '',
      'entry.1204836107': b.names || '',
      'entry.236080911': b.email || '',
      'entry.1969684539': b.phone || '',
      'entry.99424861': b.service || '',
      'entry.1179713667': b.coupon_code,
      'entry.1766454496': b.date || '',
      'entry.1495782867': b.location || '',
      'entry.2093234247': b.guests || '',
      'entry.1874064472': message
    });
    return fetch(new URL('api/enquiry', location.href), {
      method: 'POST', body: payload, credentials: 'omit',
      signal: AbortSignal.timeout(30000)
    });
  }
  let sending = false;
  let shortlist = null;
  form.querySelectorAll('button').forEach(button => button.disabled = false);
  // FormSubmit needs an absolute callback URL. Never include contact details in URLs.
  form.elements._next.value = new URL('thank-you.html', location.href).href;
  form.elements._url.value = new URL('consultation.html', location.href).href;
  if ([...form.elements.service.options].some(o => o.value === params.get('service'))) form.elements.service.value = params.get('service');
  syncGuests();
  try {
    shortlist = Serandib.readShared();
    if (shortlist) {
      const s = shortlist.settings;
      // Shared venues provide context only. The couple must choose an available service.
      form.elements.location.value = [s.city==='All Sri Lanka' && (s.province||s.district)?'':s.city,s.district,s.province,s.setting].filter(Boolean).join(' · ');
      form.elements.guests.value = s.guests;
      form.elements.date.value = s.date || String(s.year);
      const names = shortlist.ids.map(id => {
        for (const venue of window.SerandibVenueData.venues) {
          if (id === 'venue__' + venue.id) return venue.name;
          const p = venue.packages.find(p => p.id === id);
          if (p) return venue.name + ' — ' + p.name;
        }
        return id + ' (no longer listed; please confirm)';
      });
      form.elements.shortlisted_venues.value = names.join('\n');
      form.elements.shortlist_link.value = Serandib.shortlistURL(shortlist);
      const note = document.createElement('p');
      note.className = 'notice';
      note.textContent = `Your ${shortlist.ids.length} shortlisted selections will be included in your enquiry.`;
      form.prepend(note);
    } else if (params.has('shortlist')) {
      status.textContent = 'This older shortlist link cannot be loaded. Please describe your chosen venues in the message.';
    }
  } catch (error) { status.textContent = error.message; }
  for (const name of ['names', 'phone']) {
    form.elements[name].addEventListener('input', () => form.elements[name].setCustomValidity(''));
  }
  function valid() {
    syncGuests();
    if (picker && !picker.valid()) return false;
    form.elements.email.value = form.elements.email.value.trim();
    for (const name of ['names', 'phone']) {
      form.elements[name].value = form.elements[name].value.trim();
      form.elements[name].setCustomValidity(form.elements[name].value ? '' : 'Please enter your details.');
    }
    return form.reportValidity() && !form.elements._honey.value;
  }
  form.addEventListener('submit', event => {
    if (sending || !valid()) { event.preventDefault(); return; }
    if (!['http:', 'https:'].includes(location.protocol)) {
      event.preventDefault();
      status.textContent = 'Please open the hosted website to send an enquiry, or use WhatsApp or email below.';
      return;
    }
    // Preserve the original native email POST when the enhanced service UI is unavailable.
    if (!picker) {
      sending = true;
      sendButton.disabled = true;
      sendButton.textContent = 'Sending enquiry…';
      return;
    }
    event.preventDefault();
    clearDraft();
    if (navigator.onLine === false) {
      status.textContent = 'You are offline. Your details are still here. Reconnect before sending.';
      return;
    }
    sending = true;
    try {
      sendButton.disabled = true;
      sendButton.textContent = 'Sending enquiry…';
      status.textContent = 'Please keep this page open while we send your details.';
      const pass=picker.golden;
      const channel=event.submitter?.id==='whatsapp-draft'?'WhatsApp':'Website';
      const submission=postEnquiry(channel);
      if(pass)form.inert=true;
      submission.then(async response => {
        if(pass){
          if(response.error){unlock();status.textContent=response.error;return}
          picker.receipt(form,response);return;
        }
        if (!response.ok || (await response.json()).recorded !== true) return uncertain();
        location.replace(new URL('thank-you?v=serandib-next-2', location.href).href);
      }).catch(uncertain);
    } catch { uncertain(); }
  });
  function uncertain() {
    unlock();
    status.textContent = 'We couldn’t confirm delivery. Your details are still here. Please check with us on WhatsApp before sending again to avoid a duplicate.';
  }
  function unlock() {
    form.inert=false;
    sending = false;
    sendButton.disabled = false;
    sendButton.textContent = 'Send enquiry';
  }
  window.addEventListener('pageshow', () => {
    clearDraft();
    if (!picker || !sending) unlock();
  });
  function fingerprint() {
    const b = details();
    return JSON.stringify([b, !!form.elements.consent?.checked, picker?.target]);
  }
  function draft(channel) {
    clearDraft();
    if(picker?.golden)return;
    if (!valid()) return;
    const b = details();
    const lines = ['Hello Chami & Levi, we would love to discuss our wedding.',
      `Names: ${b.names}`, `Email: ${b.email || 'Not provided'}`, `Phone / WhatsApp: ${b.phone}`,
      `Date: ${b.date || 'Still deciding'}`, `Location: ${b.location || 'Open to ideas'}`,
      !guests.disabled && `Guests: ${b.guests || 'Still deciding'}`, `Services: ${b.service}`,
      b.coupon_code && '*Coupon code: ' + b.coupon_code + '* — ' + picker.target + ' only', b.vision || ''];
    if (b.shortlisted_venues) lines.push('Shortlist: ' + b.shortlisted_venues, b.shortlist_link);
    const message = lines.filter(Boolean).join('\n');
    const url = channel === 'email'
      ? 'mailto:serandib.enquiries@gmail.com?subject=' + encodeURIComponent('Wedding planning enquiry') + '&body=' + encodeURIComponent(message)
      : 'https://wa.me/94707675485?text=' + encodeURIComponent(message);
    draftChannel = channel;
    originalDraft = fingerprint();
    const link = document.createElement('a');
    function stillCurrent(event) {
      if (draftChannel === channel && originalDraft === fingerprint() && valid()) return true;
      event.preventDefault();
      clearDraft();
      return false;
    }
    link.addEventListener('click', stillCurrent);
    link.addEventListener('auxclick', stillCurrent);
    link.href = url;
    link.textContent = channel === 'email' ? 'Open email draft' : 'Open WhatsApp draft';
    if (channel !== 'email') { link.target = '_blank'; link.rel = 'noopener'; }
    const preview = document.createElement('textarea');
    preview.readOnly = true; preview.rows = 10; preview.value = message;
    preview.setAttribute('aria-label', 'Your enquiry message — copy if the app does not open');
    const copy = document.createElement('button');
    copy.type = 'button'; copy.className = 'outline-button'; copy.textContent = 'Copy message';
    copy.addEventListener('click', async event => {
      if (!stillCurrent(event)) return;
      try { await navigator.clipboard.writeText(message); copy.textContent = 'Message copied'; }
      catch { preview.focus(); preview.select(); copy.textContent = 'Select and copy the message below'; }
    });
    status.replaceChildren(document.createTextNode('Alternative draft ready. This draft has not been sent. Open your app and press Send, or use the main Send enquiry button above. '), link, document.createElement('br'), copy, preview);
  }
  document.getElementById('email-draft').addEventListener('click', () => draft('email'));
  document.getElementById('whatsapp-draft').addEventListener('click', () => draft('whatsapp'));
})();
