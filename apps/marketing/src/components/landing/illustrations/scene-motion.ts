// Drives the decorative scenes. Every scene is complete and legible in its resting frame: CSS attaches
// an animation only once this script sets data-play, so nothing is hidden without JS, below the fold,
// or with prefers-reduced-motion.
//   data-scene         plays once, when it first enters the viewport.
//   data-scene="loop"  plays while visible; data-offscreen pauses it in place and it resumes from there.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const ENTER_RATIO = 0.35;

if (!reduceMotion.matches && "IntersectionObserver" in window) {
  const once = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-play", "");
        once.unobserve(entry.target);
      }
    },
    { threshold: ENTER_RATIO },
  );
  const loop = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.toggleAttribute("data-offscreen", !entry.isIntersecting);
      if (entry.isIntersecting) entry.target.setAttribute("data-play", "");
    }
  });

  document.querySelectorAll<Element>("[data-scene]").forEach((scene) => {
    (scene.getAttribute("data-scene") === "loop" ? loop : once).observe(scene);
  });
}
