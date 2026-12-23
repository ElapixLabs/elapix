(function () {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initScrollParallax() {
    if (reducedMotion) return;
    let ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          window.requestAnimationFrame(function () {
            document.documentElement.style.setProperty("--scroll-y", window.scrollY.toFixed(1) + "px");
            ticking = false;
          });
          ticking = true;
        }
      },
      { passive: true }
    );
  }

  function initScrollReveals() {
    const targets = document.querySelectorAll(
      ".section .panel, .section .panel-elevated, .confrontation-frame, .display-hero, .lead, .hero-actions, .display-h2"
    );
    if (reducedMotion || !("IntersectionObserver" in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );

    targets.forEach(function (el, idx) {
      const siblingIndex = idx % 4;
      el.style.setProperty("--reveal-delay", siblingIndex * 55 + "ms");
      el.classList.add("reveal-ready");
      observer.observe(el);
    });
  }

  function initCardSpotlights() {
    if (reducedMotion) return;
    document.addEventListener(
      "pointermove",
      function (ev) {
        const card = ev.target && ev.target.closest
          ? ev.target.closest(".panel, .panel-elevated, .confrontation-frame")
          : null;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", (ev.clientX - rect.left).toFixed(0) + "px");
        card.style.setProperty("--spot-y", (ev.clientY - rect.top).toFixed(0) + "px");
      },
      { passive: true }
    );
  }

  function initConfrontationBeam() {
    if (reducedMotion) return;
    const frame = document.querySelector(".confrontation-frame");
    if (!frame || frame.querySelector(".scan-beam")) return;
    const beam = document.createElement("div");
    beam.className = "scan-beam";
    beam.setAttribute("aria-hidden", "true");
    frame.appendChild(beam);
  }

  function bootMotion() {
    initScrollParallax();
    initScrollReveals();
    initCardSpotlights();
    initConfrontationBeam();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMotion);
  } else {
    bootMotion();
  }
})();
