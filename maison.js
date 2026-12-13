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
  const welcome = document.querySelector(".arrival-welcome");
  if (welcome) {
    const audio = welcome.querySelector("audio");
    const button = welcome.querySelector("[data-voice-play]");
    const silent = welcome.querySelector("[data-voice-silent]");
    const status = welcome.querySelector(".voice-status");
    let intent = true,
      version = 0;
    const state = (value, message) => {
      welcome.dataset.voiceState = value;
      button.textContent =
        value === "playing"
          ? "Sound off"
          : value === "ended"
            ? "Hear it again ↺"
            : value === "ready"
              ? "Enter with sound ↗"
              : "Play welcome ↗";
      button.setAttribute(
        "aria-label",
        value === "playing"
          ? "Stop welcome audio"
          : value === "ended"
            ? "Replay welcome audio"
            : "Play welcome audio",
      );
      silent.hidden = value !== "ready";
      status.classList.toggle("sr-only", value !== "error");
      if (message) status.textContent = message;
    };
    // A trusted click also covers taps without treating scrolling as consent.
    const retryWelcome = (event) => {
      if (!event.isTrusted || document.hidden || !intent) return;
      if (event.target.closest?.("[data-voice-play], [data-voice-silent], audio, video, input, textarea, select, [contenteditable]")) return;
      if (event.type === "keydown" &&
          (event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
           !["Enter", " "].includes(event.key))) return;
      void play(true);
    };
    const clearRetry = () => {
      document.removeEventListener("click", retryWelcome, true);
      document.removeEventListener("keydown", retryWelcome, true);
    };
    const stop = () => {
      clearRetry();
      intent = false;
      ++version;
      audio.pause();
      state("silent", "Sound off. Explore at your own pace.");
    };
    const play = async (automatic = false) => {
      clearRetry();
      const ticket = ++version;
      intent = true;
      if (audio.error) audio.load();
      if (!automatic) audio.currentTime = 0;
      audio.volume = 0.85;
      claimSound(audio);
      try {
        await audio.play();
        if (ticket === version && intent && !audio.error)
          state("playing", "Welcome to Serandib.");
      } catch {
        if (ticket !== version || audio.error) return;
        if (automatic) {
          document.addEventListener("click", retryWelcome, true);
          document.addEventListener("keydown", retryWelcome, true);
        }
        state(
          automatic ? "ready" : "error",
          automatic
            ? "Tap the page to hear our welcome, or choose Continue silently."
            : "Sound could not start. Try again, or explore silently.",
        );
      }
    };
    button.addEventListener("click", () =>
      welcome.dataset.voiceState === "playing" ? stop() : void play(),
    );
    silent.addEventListener("click", stop);
    audio.addEventListener("playing", () => {
      if (!intent || audio.error) audio.pause();
      else state("playing", "Welcome to Serandib.");
    });
    audio.addEventListener("ended", () =>
      state("ended", "Welcome to Serandib."),
    );
    audio.addEventListener("timeupdate", () => {
      if (audio.duration > 0)
        welcome.style.setProperty(
          "--voice-progress",
          Math.min(100, (audio.currentTime / audio.duration) * 100) + "%",
        );
    });
    audio.addEventListener("error", () => {
      clearRetry();
      intent = false;
      ++version;
      audio.pause();
      state(
        "error",
        "Our welcome audio is unavailable. You can still explore Serandib.",
      );
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && version) stop();
      if (!document.hidden && !version) void play(true);
    });
    if (!document.hidden) void play(true);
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
