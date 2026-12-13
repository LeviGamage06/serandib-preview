/* Spatial interaction controller: progressive, bounded, keyboard accessible. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover:hover) and (pointer:fine)");
  const moving = () =>
    !reduced.matches && root.dataset.motion !== "off" && !document.hidden;
  const stage = document.getElementById("memory-stage");
  const liveAnimations = new Set();
  function animate(el, frames, options) {
    if (!moving() || !el?.animate) return;
    const a = el.animate(frames, options);
    liveAnimations.add(a);
    a.onfinish = a.oncancel = () => liveAnimations.delete(a);
  }
  document
    .querySelectorAll(
      ".immersive-copy h1,.immersive-copy .eyebrow,.immersive-actions",
    )
    .forEach((el, i) =>
      animate(
        el,
        [
          { opacity: 0.15, transform: "translateY(20px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 950, delay: i * 100, easing: "cubic-bezier(.22,1,.36,1)" },
      ),
    );
  const film = document.getElementById("ring-film");
  if (film) {
    // Inline playback may be suspended while the tab is in the background.
    const resumeFilm = () => {
      if (film.error || document.hidden || !film.paused) return;
      film.muted = true;
      film.play().catch(() => {
        // A browser may require a gesture. Keep the poster visible until then.
        document.addEventListener("pointerdown", resumeFilm, { once: true });
      });
    };
    resumeFilm();
    document.addEventListener("visibilitychange", resumeFilm);
    window.addEventListener("pageshow", resumeFilm);
  }
  if (stage) {
    const moods = {
      garden: {
        image: "golden-promise",
        caption: "The feeling of forever.",
        description: "Soft light, quiet moments, a love that feels at home.",
        alt: "A couple sharing a quiet moment beneath a lakeside tree in Sri Lanka",
        number: "01 / 03",
      },
      heritage: {
        image: "garden-walk",
        caption: "Rooted in something beautiful.",
        description: "Treasured traditions, thoughtfully made your own.",
        alt: "A bride and groom in traditional Sri Lankan attire walking through a garden",
        number: "02 / 03",
      },
      romance: {
        image: "crimson-bride",
        caption: "Love, in its richest colour.",
        description: "A richer palette. A little drama. All your personality.",
        alt: "A bride in burgundy with a bouquet of red roses",
        number: "03 / 03",
      },
    };
    const image = document.getElementById("mood-image");
    const buttons = [...stage.querySelectorAll("[data-mood]")];
    let selection = 0;
    function choose(button) {
      const mood = moods[button.dataset.mood];
      const version = ++selection;
      buttons.forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      stage.dataset.mood = button.dataset.mood;
      stage.dataset.changing = "true";
      const next = new Image();
      next.src = "assets/editorial/" + mood.image + "-1280.webp";
      const commit = () => {
        if (version !== selection) return;
        image.src = next.src;
        image.srcset = `assets/editorial/${mood.image}-640.webp 640w, assets/editorial/${mood.image}-1280.webp 1280w`;
        image.alt = mood.alt;
        image.dispatchEvent(new Event("moodchange"));
        document.getElementById("mood-caption").textContent = mood.caption;
        document.getElementById("mood-number").textContent = mood.number;
        document.getElementById("mood-description").textContent =
          mood.description;
        stage.dataset.changing = "false";
      };
      next
        .decode()
        .then(commit)
        .catch(() => {
          if (version !== selection) return;
          stage.dataset.changing = "false";
          stage.dataset.mood = stage.dataset.loadedMood || "garden";
          document.getElementById("mood-description").textContent =
            "This photograph could not load. Please choose another feeling or try again.";
          buttons.forEach((b) =>
            b.setAttribute(
              "aria-pressed",
              String(b.dataset.mood === (stage.dataset.loadedMood || "garden")),
            ),
          );
        });
      next.addEventListener(
        "load",
        () => {
          if (version === selection)
            stage.dataset.loadedMood = button.dataset.mood;
        },
        { once: true },
      );
    }
    buttons.forEach((button, i) => {
      button.addEventListener("click", () => choose(button));
      button.addEventListener("keydown", (event) => {
        let index;
        if (event.key === "ArrowRight") index = (i + 1) % buttons.length;
        if (event.key === "ArrowLeft")
          index = (i + buttons.length - 1) % buttons.length;
        if (event.key === "Home") index = 0;
        if (event.key === "End") index = buttons.length - 1;
        if (index !== undefined) {
          event.preventDefault();
          buttons[index].focus();
          choose(buttons[index]);
        }
      });
    });
  }
  const surfaces = [
    ...document.querySelectorAll("[data-depth-surface],.service-grid article"),
  ];
  let frame = 0;
  const pending = new Map();
  function flush() {
    frame = 0;
    for (const [el, { x, y }] of pending) {
      el.style.setProperty("--mx", x.toFixed(3));
      el.style.setProperty("--my", y.toFixed(3));
      el.style.setProperty("--tx", x.toFixed(3));
      el.style.setProperty("--ty", y.toFixed(3));
    }
    pending.clear();
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    pending.clear();
    surfaces.forEach((el) => {
      for (const key of ["--mx", "--my", "--tx", "--ty"])
        el.style.removeProperty(key);
    });
  }
  for (const el of surfaces) {
    el.addEventListener(
      "pointermove",
      (event) => {
        if (!moving() || !fine.matches || event.pointerType === "touch") return;
        const r = el.getBoundingClientRect();
        const x = Math.max(
          -1,
          Math.min(1, ((event.clientX - r.left) / r.width) * 2 - 1),
        );
        const y = Math.max(
          -1,
          Math.min(1, ((event.clientY - r.top) / r.height) * 2 - 1),
        );
        pending.set(el, { x, y });
        if (!frame) frame = requestAnimationFrame(flush);
      },
      { passive: true },
    );
    el.addEventListener("pointerleave", () => {
      pending.set(el, { x: 0, y: 0 });
      if (!frame) frame = requestAnimationFrame(flush);
    });
  }
  function sync() {
    if (!moving()) {
      for (const a of liveAnimations) a.cancel();
      liveAnimations.clear();
      reset();
    }
  }
  new MutationObserver(sync).observe(root, {
    attributes: true,
    attributeFilter: ["data-motion"],
  });
  reduced.addEventListener("change", sync);
  fine.addEventListener("change", reset);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => {
    reset();
  });
  window.addEventListener("pageshow", () => {
    sync();
  });
})();
