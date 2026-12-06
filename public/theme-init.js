// Runs before first paint so a saved theme never flashes. No network, no dependencies.
// Dark-first: with no saved choice the app opens dark.
(function () {
  try {
    var t = localStorage.getItem("ai-cv-coach.pref.theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.setAttribute("data-theme", "dark");
  } catch (e) {
    /* storage blocked: dark by default */
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
