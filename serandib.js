/* A small, progressive motion layer. Existing planning controllers remain in place. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const running = new Set();
  const canMove = () =>
    !reduced.matches && root.dataset.motion !== "off" && !document.hidden;
  const stop = () => {
    for (const animation of running) animation.cancel();
    running.clear();
  };
  function animate(el, frames, options) {
    if (!canMove() || !el?.animate) return;
    const animation = el.animate(frames, options);
    running.add(animation);
    animation.onfinish = animation.oncancel = () => running.delete(animation);
  }
  const cover = document.querySelector(".love-cover");
  if (cover) {
    animate(
      cover.querySelector(".cover-photograph img"),
      [{ transform: "scale(1.07)" }, { transform: "scale(1.005)" }],
      { duration: 1800, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
    cover.querySelectorAll("h1>span").forEach((line, i) =>
      animate(
        line,
        [
          { opacity: 0.15, transform: "translateY(28px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        {
          duration: 1000,
          delay: 140 + i * 160,
          easing: "cubic-bezier(.22,1,.36,1)",
          fill: "backwards",
        },
      ),
    );
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          if (entry.target.contains(document.activeElement)) continue;
          animate(
            entry.target,
            [
              { opacity: 0.1, transform: "translateY(28px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" },
          );
          if (entry.target.matches(".manifesto")) {
            const flower = entry.target.querySelector(".love-flower path");
            animate(
              flower,
              [
                { strokeDasharray: "800", strokeDashoffset: "800" },
                { strokeDasharray: "800", strokeDashoffset: "0" },
              ],
              { duration: 2100, easing: "ease-out" },
            );
          }
        }
      },
      { threshold: 0.07 },
    );
    document
      .querySelectorAll(
        ".manifesto,.feeling-poem,.journal-image,.digital-copy,.invitation-preview,.invitation-tier",
      )
      .forEach((el) => observer.observe(el));
    window.addEventListener("pagehide", () => {
      observer.disconnect();
      stop();
    });
  }
  new MutationObserver(() => {
    if (!canMove()) stop();
  }).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
  reduced.addEventListener("change", () => {
    if (reduced.matches) stop();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  // The original controller manages click/Escape; keep desktop resize behaviour aligned.
  matchMedia("(min-width:1101px)").addEventListener("change", (e) => {
    if (e.matches) {
      document.getElementById("nav")?.classList.remove("open");
      document.querySelector(".menu")?.setAttribute("aria-expanded", "false");
    }
  });
})();
