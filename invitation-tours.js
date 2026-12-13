/* Screenshot tours are read-only. No iframes, guest requests, form submissions or sound. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tours = [];
  const allowed = () =>
    !reduced.matches && root.dataset.motion !== "off" && !document.hidden;
  const dataSaver = navigator.connection?.saveData === true;
  document
    .querySelectorAll("[data-invitation-tour]")
    .forEach((figure, order) => {
      const track = figure.querySelector(".tour-track");
      const frames = [...track.querySelectorAll("img")];
      const toggle = figure.querySelector("[data-tour-toggle]");
      const toggleText = document.createTextNode("");
      const toggleIcon = document.createElement("span");
      toggleIcon.setAttribute("aria-hidden", "true");
      toggle.replaceChildren(toggleText, toggleIcon);
      const choices = [...figure.querySelectorAll("[data-tour-scene]")];
      const message = figure.querySelector(".tour-message");
      const label = figure.querySelector("[data-tour-label]");
      const count = figure.querySelector("[data-tour-count]");
      const name = figure.dataset.invitationTour;
      let index = 0,
        paused = dataSaver,
        visible = false,
        hovered = false,
        focused = false,
        timer = 0,
        version = 0,
        animation = null,
        failed = false,
        playThroughInteraction = false;
      const moving = () =>
        allowed() &&
        !paused &&
        visible &&
        ((!hovered && !focused) || playThroughInteraction) &&
        !failed;
      const stop = () => {
        clearTimeout(timer);
        timer = 0;
        figure.dataset.tourLoading = "false";
        animation?.cancel();
        animation = null;
      };
      const load = async (i) => {
        const image = frames[i];
        if (!image.getAttribute("src")) image.src = image.dataset.src;
        try {
          await image.decode();
          return image.naturalWidth > 0;
        } catch {
          return false;
        }
      };
      const paint = () => {
        message.classList.toggle("sr-only", !failed);
        const locked = reduced.matches || root.dataset.motion === "off";
        toggle.disabled = locked;
        // Preserve the hit target while pointer/focus events repaint the state.
        toggleText.data = `${failed ? "Retry" : paused || locked ? "Play" : "Pause"} `;
        toggleIcon.textContent = failed ? "↻" : paused || locked ? "▷" : "Ⅱ";
        toggle.setAttribute(
          "aria-label",
          `${failed ? "Retry" : paused || locked ? "Play" : "Pause"} ${name} preview`,
        );
        toggle.setAttribute("aria-pressed", String(paused || locked));
        toggle.title = locked
          ? "Following your motion preference. Select scenes without animation."
          : "Pause or play the automatic design tour";
        choices.forEach((b, i) =>
          b.setAttribute("aria-pressed", String(i === index)),
        );
        label.textContent = frames[index].dataset.scene;
        count.textContent = String(index + 1).padStart(2, "0");
        figure.dataset.tourIndex = String(index);
        figure.dataset.tourPlaying = String(moving());
      };
      const schedule = (delay = 5200 + order * 450) => {
        clearTimeout(timer);
        timer = 0;
        if (moving())
          timer = setTimeout(
            () => void show((index + 1) % frames.length, false),
            delay,
          );
        paint();
      };
      const show = async (next, manual) => {
        stop();
        const ticket = ++version;
        if (manual) {
          paused = true;
          failed = false;
          playThroughInteraction = false;
        }
        figure.dataset.tourLoading = "true";
        if (!(await load(next))) {
          if (ticket !== version) return;
          failed = true;
          message.textContent =
            "This scene is unavailable. Retry, choose another scene, or open the full design.";
          figure.dataset.tourLoading = "false";
          paint();
          return;
        }
        if (ticket !== version) return;
        figure.dataset.tourLoading = "false";
        if (!manual && !moving()) {
          paint();
          return;
        }
        const previous = index,
          from = getComputedStyle(track).transform;
        index = next;
        const to = `translateY(-${(index * 100) / frames.length}%)`;
        track.style.transform = to;
        // Normal scenes scroll forward; the end returns through a quiet dissolve.
        if (allowed() && typeof track.animate === "function") {
          animation = track.animate(
            next === 0 && previous > 0
              ? [{ opacity: 0 }, { opacity: 1 }]
              : [{ transform: from }, { transform: to }],
            {
              duration: next === 0 ? 700 : 1850,
              easing: "cubic-bezier(.25,.1,.25,1)",
            },
          );
          try {
            await animation.finished;
          } catch {
            /* Cancellation settles at the authored frame. */
          }
        }
        if (ticket !== version) return;
        animation = null;
        message.textContent = "";
        if (manual)
          message.textContent = `${frames[index].dataset.scene}. Automatic tour paused.`;
        schedule();
      };
      const sync = () => {
        stop();
        schedule();
      };
      toggle.hidden = false;
      figure.querySelector(".tour-scenes").hidden = false;
      toggle.addEventListener("click", () => {
        if (failed) {
          failed = false;
          frames[(index + 1) % frames.length].removeAttribute("src");
          paused = false;
          void show((index + 1) % frames.length, false);
        } else {
          paused = !paused;
          playThroughInteraction = !paused;
          message.textContent = paused
            ? "Automatic tour paused. Choose a scene to explore."
            : "Automatic tour resumed.";
          sync();
        }
      });
      choices.forEach((button, i) =>
        button.addEventListener("click", () => void show(i, true)),
      );
      figure.addEventListener("mouseenter", () => {
        hovered = true;
        sync();
      });
      figure.addEventListener("mouseleave", () => {
        hovered = false;
        playThroughInteraction = false;
        sync();
      });
      figure.addEventListener("focusin", () => {
        focused = document.activeElement?.matches(":focus-visible") === true;
        playThroughInteraction = false;
        sync();
      });
      figure.addEventListener("focusout", () => {
        queueMicrotask(() => {
          focused =
            figure.contains(document.activeElement) &&
            document.activeElement?.matches(":focus-visible") === true;
          sync();
        });
      });
      const tour = {
        sync,
        stop,
        figure,
        visible: (value) => {
          visible = value;
          sync();
        },
      };
      tours.push(tour);
      figure.dataset.tourReady = "true";
      paint();
    });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) =>
          tours
            .find((t) => t.figure === entry.target)
            ?.visible(entry.isIntersecting),
        ),
      { threshold: 0.25 },
    );
    tours.forEach((t) => observer.observe(t.figure));
  } else tours.forEach((t) => t.visible(true));
  new MutationObserver(() => tours.forEach((t) => t.sync())).observe(root, {
    attributes: true,
    attributeFilter: ["data-motion"],
  });
  reduced.addEventListener("change", () => tours.forEach((t) => t.sync()));
  document.addEventListener("visibilitychange", () =>
    tours.forEach((t) => t.sync()),
  );
  window.addEventListener("pagehide", () => tours.forEach((t) => t.stop()));
  window.addEventListener("pageshow", () => tours.forEach((t) => t.sync()));
})();
