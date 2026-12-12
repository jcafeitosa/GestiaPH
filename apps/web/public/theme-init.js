// Apply the stored theme before first paint to avoid a flash. Keep in sync with src/lib/theme.ts.
(function () {
  try {
    var choice = localStorage.getItem("gestiaph-theme");
    var dark =
      choice === "dark" ||
      ((choice !== "light") && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  } catch (error) {
    // Storage can be blocked; the default light theme stays in place.
  }
})();
