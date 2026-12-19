// Plays each decorative scene once, when it first enters the viewport.
// Scenes start in their hidden frame only after this script marks them data-ready,
// so a page without JS keeps every scene in its complete final state.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const scenes = document.querySelectorAll<SVGSVGElement>("svg[data-scene]");

if (!reduceMotion.matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-play", "");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.35 },
  );

  scenes.forEach((scene) => {
    scene.setAttribute("data-ready", "");
    observer.observe(scene);
  });
}
