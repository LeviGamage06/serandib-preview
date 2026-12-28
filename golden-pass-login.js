// Use Desk's registered WebAuthn credentials. No enrolment or CEO codes here.
(() => {
  "use strict";
  const verifier = document.currentScript.dataset.verifier;
  // This script may load before or after the session gate replaces the dashboard.
  if (document.getElementById("ceo")) mount();
  else document.addEventListener("studio-locked",mount,{once:true});

  function mount() {
    const studio = "/GoldenPassStudio";
    const rp = "www.serandibweddingplanning.web.lk";
    const primary = document.getElementById("ceo");
    const phone = document.getElementById("phone");
    const feedback = document.getElementById("feedback");
    const status = (message, error = false) => {
      feedback.textContent = message;
      feedback.toggleAttribute("data-error", error);
    };
    if (location.hostname !== rp || !window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials?.get) {
      status("Open this page in a browser with passkey support or use the alternative sign-in.");
      return;
    }
    const encode = input => btoa(String.fromCharCode(...new Uint8Array(input)))
      .replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
    const decode = input => Uint8Array.from(atob(input.replaceAll("-","+").replaceAll("_","/")), c => c.charCodeAt(0));

    // An older browser-bound credential may need its public ID. The other-device
    // chooser always uses discovery so a saved local ID cannot exclude a phone.
    function deviceIds() {
      const result = [];
      for (const key of ["serandib.platform.v1", "serandib.device.v1"]) {
        try {
          const id = JSON.parse(localStorage.getItem(key))?.id;
          if (typeof id === "string" && /^[A-Za-z0-9_-]{1,1400}$/.test(id)) {
            result.push({type:"public-key", id:decode(id)});
          }
        } catch { /* Private browsing or missing preferences. Use discovery. */ }
      }
      return result;
    }
    async function post(url, data, local = false) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), local ? 40000 : 25000);
      try {
        const response = await fetch(url, {
          method:"POST", cache:"no-store", redirect:"error", referrerPolicy:local ? "origin" : "no-referrer",
          credentials:local ? "same-origin" : "omit", signal:controller.signal,
          headers:{"Content-Type":local ? "application/json" : "text/plain;charset=UTF-8"},
          body:JSON.stringify(data)
        });
        if (!response.ok) throw Error([400,401,403,409].includes(response.status) ? "denied" : "connection");
        return await response.json();
      } finally { clearTimeout(timer); }
    }
    let working = false;
    function setBusy(value) { working = primary.disabled = phone.disabled = value; }
    async function signIn(nearby) {
      if (working) return;
      setBusy(true);
      status(nearby ? "Choose a nearby phone, then approve on that phone." : "Choose your Serandib CEO passkey.");
      try {
        const {challenge} = await post(verifier,{action:"options"});
        if (!challenge) throw Error("connection");
        const publicKey = {
          challenge:decode(challenge), rpId:rp, timeout:90000, userVerification:"required",
          allowCredentials:nearby ? [] : deviceIds(),
          ...(nearby ? {hints:["hybrid"]} : {})
        };
        const credential = await navigator.credentials.get({publicKey});
        if (!credential || credential.type !== "public-key") throw Error("denied");
        status("Verifying your CEO passkey…");
        const a = credential.response;
        const {ticket} = await post(verifier,{
          action:"assert", challenge, id:encode(credential.rawId),
          auth:encode(a.authenticatorData), sig:encode(a.signature), client:encode(a.clientDataJSON)
        });
        if (!/^[A-Za-z0-9_-]{43}$/.test(ticket || "")) throw Error("denied");
        const result = await post(studio+"?api=ceo-passkey",{ticket},true);
        if (result.ok !== true) throw Error("denied");
        status("Opening Golden Pass Studio…");
        location.replace(studio);
      } catch (err) {
        if (err.name === "NotAllowedError" || err.name === "AbortError") {
          status("Sign-in did not finish. Try again or choose a nearby phone with your passkey.",true);
        } else if (err.message === "denied") {
          status("Choose a registered Serandib CEO passkey. You can also use the alternative sign-in.",true);
        } else {
          status("Could not reach the sign-in service. Please retry or use the alternative sign-in.",true);
        }
        setBusy(false);
      }
    }
    primary.addEventListener("click", () => signIn(false));
    phone.addEventListener("click", () => signIn(true));
    setBusy(false);
  }
})();
