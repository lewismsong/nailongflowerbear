(() => {
  "use strict";
  const BLUE_START = 14;
  const BLUE_END = 17;
  let season = "meadow";
  let januaryChoice;
  try {
    const saved = localStorage.getItem("ily:activeTheme");
    if (["christmas", "winter", "party"].includes(saved)) season = saved;
    januaryChoice = JSON.parse(localStorage.getItem("ily:januaryChoice"));
  } catch {}
  window.setSiteSeason = next => {
    if (window.januaryYear) {
      januaryChoice = { year: window.januaryYear, theme: next };
      try { localStorage.setItem("ily:januaryChoice", JSON.stringify(januaryChoice)); } catch {}
    } else {
      season = next;
      try { localStorage.setItem("ily:activeTheme", season); } catch {}
    }
    updateSeasonalTheme();
  };
  const dateFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit"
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
    const januaryYear = month === "01" ? parts.find(part => part.type === "year").value : null;
    if (window.januaryYear !== januaryYear) {
      window.januaryYear = januaryYear;
      window.dispatchEvent(new Event("january-change"));
    }
    const januaryTheme = januaryChoice?.year === januaryYear ? januaryChoice.theme : "party";
    const blue = Boolean(januaryYear) && (Number(day) === BLUE_START
      || (Number(day) > BLUE_START && Number(day) <= BLUE_END && januaryTheme === "party"));
    const theme = birthday ? "birthday" : blue ? "party" : januaryYear ? januaryTheme : season;
    const root = document.documentElement;
    const editionChanged = (root.dataset.edition === "blue") !== blue;
    if (root.dataset.season === theme && !editionChanged) return;
    root.dataset.season = theme;
    if (blue) root.dataset.edition = "blue";
    else delete root.dataset.edition;
    // pages left open overnight refresh their colours and house too.
    if (editionChanged) window.dispatchEvent(new Event("january-change"));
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
