// Runs before the first paint, as a plain script, so a dark or dimmed page
// never flashes white. look.js takes over once the app has loaded.
(function () {
  try {
    var s = JSON.parse(localStorage.getItem("vt.settings.v1") || "{}");
    var root = document.documentElement;
    if (s.dim === true) {
      root.setAttribute("data-theme", "dark");
      root.setAttribute("data-dim", "");
    } else if (s.theme === "dark" || s.theme === "light") root.setAttribute("data-theme", s.theme);
  } catch (e) {}
})();
