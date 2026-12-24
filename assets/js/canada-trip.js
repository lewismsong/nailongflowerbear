(() => {
  // count to the start of january 13 in toronto until an arrival time is known.
  const arrival = Date.parse("2027-01-13T00:00:00-05:00");
  const dayFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric",
  });
  window.canadaTrip = {
    day(index) {
      const date = new Date(arrival);
      date.setUTCDate(date.getUTCDate() + index);
      const label = dayFormat.format(date).toLowerCase() + (index === 0 ? " · khali arrives" : "");
      return { key: "day-" + (index + 1), label };
    },
    countdown(now = Date.now()) {
      if (now >= arrival + 86400000) return "together in canada 🇨🇦";
      if (now >= arrival) return "khali arrives today 🇨🇦";
      const minutes = Math.ceil((arrival - now) / 60000);
      return Math.floor(minutes / 1440) + "d " + Math.floor(minutes / 60) % 24 + "h "
        + minutes % 60 + "m until canada 🇨🇦";
    },
  };
  const timer = document.getElementById("canada-countdown");
  function render() {
    if (!document.hidden) timer.textContent = window.canadaTrip.countdown();
  }
  render();
  setInterval(render, 60000);
  document.addEventListener("visibilitychange", render);
})();
