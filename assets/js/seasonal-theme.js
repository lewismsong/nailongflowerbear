(() => {
  "use strict";
  let season = "meadow";
  try {
    const saved = localStorage.getItem("ily:activeTheme");
    if (saved === "christmas" || saved === "winter") season = saved;
  } catch {}
  window.setSiteSeason = next => {
    season = next;
    try { localStorage.setItem("ily:activeTheme", season); } catch {}
    updateSeasonalTheme();
  };
  const dateFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto", month: "2-digit", day: "2-digit"
  });
  function dressPoofy() {
    const whale = document.querySelector("[data-poofy]");
    if (!whale) return;
    const christmas = document.documentElement.dataset.season === "christmas";
    whale.src = christmas ? "assets/images/optimized/poofy-santa.webp" : "assets/images/optimized/pakku-whale.webp";
  }
  document.addEventListener("DOMContentLoaded", dressPoofy, { once: true });
  function updateSeasonalTheme() {
    const parts = dateFormat.formatToParts(new Date());
    const month = parts.find(part => part.type === "month").value;
    const day = parts.find(part => part.type === "day").value;
    const birthday = month === "11" && day === "30";
    const theme = birthday ? "birthday" : season;
    if (document.documentElement.dataset.season === theme) return;
    document.documentElement.dataset.season = theme;
    dressPoofy();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue("--bg-bottom").trim();
  }
  updateSeasonalTheme();
  setInterval(() => { if (!document.hidden) updateSeasonalTheme(); }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateSeasonalTheme();
  });
})();
