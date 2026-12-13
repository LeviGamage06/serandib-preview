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
  let rings = null,
    loadPromise = null,
    visible = true,
    turns = 0,
    pendingTurns = 0,
    loadVersion = 0;
  const sculpture = document.getElementById("ring-sculpture");
  const ringButton = document.getElementById("turn-rings");
  const canvas = document.getElementById("ring-canvas");
  const fallbackState = (state) => {
    if (sculpture)
      sculpture.dataset.renderer = state === "webgl" ? "webgl" : "illustration";
  };
  function loadRings() {
    if (loadPromise || !canvas) return loadPromise;
    let context;
    try {
      context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      context = null;
    }
    if (!context) {
      sculpture.dataset.graphicsError = "WebGL2Unavailable";
      pendingTurns = 0;
      return Promise.resolve();
    }
    const version = ++loadVersion;
    loadPromise = import("./depth-rings.js")
      .then((module) => {
        if (version !== loadVersion) return;
        // A failed or unavailable WebGL context leaves the complete illustration intact.
        rings = module.createRingSculpture(canvas, {
          onState: fallbackState,
          context,
        });
        rings.setMotion(moving());
        rings.setVisible(visible);
        while (pendingTurns > 0) {
          rings.rotate();
          pendingTurns--;
        }
      })
      .catch((error) => {
        fallbackState("illustration");
        sculpture.dataset.graphicsError = error.name;
        loadPromise = null;
      });
    return loadPromise;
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
    ringButton.addEventListener("click", () => {
      turns++;
      sculpture.style.setProperty("--ring-turn", turns * 45 + "deg");
      sculpture.dataset.turns = String(turns);
      if (rings) rings.rotate();
      else {
        pendingTurns++;
        loadRings();
      }
    });
    const heroVisibility = new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        rings?.setVisible(visible);
      },
      { rootMargin: "80px" },
    );
    heroVisibility.observe(stage);
    // The static photographic cover paints first; 3D is deferred and uses local files only.
    const begin = () => {
      if (moving() && !navigator.connection?.saveData && fine.matches)
        loadRings();
    };
    const idle = () => {
      if ("requestIdleCallback" in window)
        requestIdleCallback(begin, { timeout: 2200 });
      else setTimeout(begin, 800);
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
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
      if (el === stage?.querySelector(".photo-world")) rings?.pointer(x, y);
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
    rings?.pointer(0, 0);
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
    rings?.setMotion(moving());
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
    sync();
    reset();
    rings?.setVisible(false);
  });
  window.addEventListener("pageshow", () => {
    rings?.setVisible(visible);
    sync();
  });
})();
