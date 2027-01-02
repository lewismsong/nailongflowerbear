(() => {
  "use strict";

  const DEFAULTS = { colors: { khali: "#CF6265", lewis: "#63977B", base: "#719783" }, house: "christmas-tree" };
  const WINTER = { colors: { khali: "#A69CEB", lewis: "#61BCE9", base: "#89C8FF" }, house: "igloo" };
  const MEADOW = { colors: { khali: "#EF948F", lewis: "#78B86A", base: "#A7D966" }, house: "bonfire" };
  const PARTY = { colors: { khali: "#EF948F", lewis: "#83B9B0", base: "#F6B7C0" }, house: "birthday-lamb" };
  // never saved or offered in settings.
  const BLUE = { colors: { khali: "#7DB9EA", lewis: "#3A6FB5", base: "#9CCBF2" }, house: "bear-house" };
  const HOUSES = {
    "bear-house": { label: "bear house", image: "assets/images/optimized/bear-house.webp?v=1" },
    "birthday-lamb": { label: "birthday lamb", image: "assets/images/optimized/birthday-lamb.webp" },
    bonfire: { label: "bonfire", image: "assets/images/bonfire.svg?v=2" },
    igloo: { label: "igloo", image: "assets/images/optimized/igloo.webp?v=3" },
    "christmas-tree": { label: "christmas tree", image: "assets/images/optimized/christmas-cat-tree.webp" },
    temple: { label: "temple", image: "assets/images/optimized/chinese-temple.webp" },
    "cat-house": { label: "cat house", image: "assets/images/optimized/cat-house.webp" },
    "koala-tree": { label: "mango tree", image: "assets/images/optimized/mango-tree-heart.webp" },
  };

  function normalizeHex(value) {
    if (typeof value !== "string") return null;
    const hex = value.trim().replace(/^#/, "");
    return /^[\da-f]{6}$/i.test(hex) ? "#" + hex.toUpperCase() : null;
  }

  function normalize(value, defaults = DEFAULTS) {
    const house = value?.house === "ice-palace" ? "igloo" : value?.house;
    return {
      colors: Object.fromEntries(Object.entries(defaults.colors).map(([person, color]) =>
        [person, normalizeHex(value?.colors?.[person]) || color])),
      house: Object.hasOwn(HOUSES, house) ? house : defaults.house,
    };
  }

  function changes(previous, next) {
    const updates = {};
    for (const person of Object.keys(DEFAULTS.colors)) {
      if (previous.colors[person] !== next.colors[person]) updates["colors/" + person] = next.colors[person];
    }
    if (previous.house !== next.house) updates.house = next.house;
    return updates;
  }

  // the original settings paths retain the existing christmas palette and house.
  function presets(value, januaryYear = null) {
    // january selections expire without replacing the regular theme.
    const choice = januaryYear ? value?.januaryChoice : null;
    const selected = januaryYear
      ? (choice?.year === januaryYear ? choice.theme : "party")
      : value?.activeTheme;
    return {
      januaryYear,
      season: ["winter", "christmas", "party", "meadow"].includes(selected)
        ? selected : januaryYear ? "party" : "meadow",
      party: normalize(value?.party, PARTY),
      meadow: normalize(value?.meadow, MEADOW),
      christmas: normalize(value),
      winter: normalize(value?.winter, WINTER),
    };
  }

  function presetChanges(previous, next) {
    const updates = {};
    if (previous.season !== next.season) {
      if (next.januaryYear) updates.januaryChoice = { year: next.januaryYear, theme: next.season };
      else updates.activeTheme = next.season;
    }
    const season = next.season;
    const prefix = season === "christmas" ? "" : season + "/";
    for (const [key, value] of Object.entries(changes(previous[season], next[season]))) {
      updates[prefix + key] = value;
    }
    return updates;
  }

  const model = { DEFAULTS, WINTER, MEADOW, PARTY, BLUE, HOUSES, normalizeHex, normalize, changes, presets, presetChanges };
  globalThis.SettingsModel = model;
  if (typeof module !== "undefined") module.exports = model;
})();
