(() => {
  "use strict";

  const STORAGE_KEYS = {
    catStartedAt: "ily:pixelCatStartedAt",
    catPosition: "ily:pixelCatPosition",
    housePosition: "ily:pixelHousePosition",
  };
  const EDGE = 8;
  const CAT_SPEED = 22;
  const SAVE_INTERVAL = 500;
  const HEART_COLORS = ["#E86A85", "#FF8FA5", "#FFC94D"];
  const CAT_BEHAVIORS = [
    { name: "walking", duration: 7000 },
    { name: "idle", duration: 3200 },
    { name: "walking", duration: 5400 },
    { name: "sitting", duration: 4800 },
    { name: "rolling", duration: 3600 },
    { name: "idle", duration: 1800 },
    { name: "walking", duration: 8400 },
    { name: "playing", duration: 3000 },
    { name: "idle", duration: 5200 },
  ];
  const CAT_CYCLE_DURATION = CAT_BEHAVIORS.reduce((total, behavior) => total + behavior.duration, 0);
  const CAT_WALKING_DURATION = CAT_BEHAVIORS.reduce(
    (total, behavior) => total + (behavior.name === "walking" ? behavior.duration : 0),
    0,
  );
  const CAT_MARKUP = `
    <span class="pixel-cat-direction" aria-hidden="true">
      <span class="pixel-cat-sprite"></span>
    </span>`;
  const HOUSE_MARKUP = `
    <img class="pixel-house-image" alt="" draggable="false" />`;
  const HEART_MARKUP = `
    <svg viewBox="0 0 7 6" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" />
    </svg>`;

  function readStoredPosition(key) {
    const position = appStorage.getJson(key);
    if (!Number.isFinite(position?.x) || !Number.isFinite(position?.bottom)) return null;
    return position;
  }

  function pixelCatStartedAt() {
    const storedValue = Number(appStorage.get(STORAGE_KEYS.catStartedAt));
    if (Number.isFinite(storedValue) && storedValue > 0) return storedValue;
    const startedAt = Date.now();
    appStorage.set(STORAGE_KEYS.catStartedAt, startedAt);
    return startedAt;
  }

  function getPixelCatBehavior(elapsedTime) {
    const completedCycles = Math.floor(elapsedTime / CAT_CYCLE_DURATION);
    let cycleTime = elapsedTime % CAT_CYCLE_DURATION;
    let walkingTime = completedCycles * CAT_WALKING_DURATION;

    for (const behavior of CAT_BEHAVIORS) {
      if (cycleTime <= behavior.duration) {
        if (behavior.name === "walking") walkingTime += cycleTime;
        return { name: behavior.name, walkingTime };
      }
      if (behavior.name === "walking") walkingTime += behavior.duration;
      cycleTime -= behavior.duration;
    }

    return { name: "idle", walkingTime };
  }

  function createButton(className, label, markup) {
    const button = document.createElement("button");
    button.className = className;
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.innerHTML = markup;
    return button;
  }

  function releasePixelHearts(cat) {
    const catBounds = cat.getBoundingClientRect();
    const centerX = catBounds.left + catBounds.width / 2;
    const top = catBounds.top + 8;

    for (let index = 0; index < 7; index++) {
      const heart = document.createElement("span");
      heart.className = "pixel-cat-heart";
      heart.innerHTML = HEART_MARKUP;
      heart.style.left = centerX + "px";
      heart.style.top = top + "px";
      heart.style.setProperty("--heart-color", HEART_COLORS[index % HEART_COLORS.length]);
      heart.style.setProperty("--heart-drift", ((index - 3) * 12 + (Math.random() - 0.5) * 10) + "px");
      heart.style.setProperty("--heart-delay", index * 0.045 + "s");
      document.body.appendChild(heart);
      heart.addEventListener("animationend", () => heart.remove(), { once: true });
      setTimeout(() => heart.remove(), 2200);
    }

    cat.classList.remove("loved");
    requestAnimationFrame(() => cat.classList.add("loved"));
    setTimeout(() => cat.classList.remove("loved"), 550);
  }

  class PersistentDraggable {
    constructor(element, options) {
      this.element = element;
      this.storageKey = options.storageKey;
      this.edge = options.edge ?? EDGE;
      this.getExtraState = options.getExtraState ?? (() => ({}));
      this.onDragStart = options.onDragStart ?? (() => {});
      this.onDrop = options.onDrop ?? (() => false);
      this.onCancel = options.onCancel ?? (() => {});

      const storedPosition = options.storedPosition ?? readStoredPosition(this.storageKey);
      this.x = storedPosition?.x ?? options.initialPosition.x;
      this.bottom = storedPosition?.bottom ?? options.initialPosition.bottom;
      this.activePointerId = null;
      this.dragged = false;
      this.suppressClick = false;
      this.dirty = true;
      this.attachPointerEvents();
    }

    get isDragging() {
      return this.activePointerId !== null;
    }

    clamp() {
      const maximumX = Math.max(this.edge, window.innerWidth - this.element.offsetWidth - this.edge);
      const maximumBottom = Math.max(this.edge, window.innerHeight - this.element.offsetHeight - this.edge);
      const clampedX = Math.min(Math.max(this.x, this.edge), maximumX);
      const clampedBottom = Math.min(Math.max(this.bottom, this.edge), maximumBottom);
      this.dirty ||= clampedX !== this.x || clampedBottom !== this.bottom;
      this.x = clampedX;
      this.bottom = clampedBottom;
      return maximumX;
    }

    setPosition(x, bottom) {
      this.x = x;
      this.bottom = bottom;
      this.dirty = true;
      this.clamp();
      this.render();
    }

    render() {
      this.element.style.left = this.x + "px";
      this.element.style.bottom = this.bottom + "px";
    }

    save() {
      appStorage.setJson(this.storageKey, { x: this.x, bottom: this.bottom, ...this.getExtraState() });
      this.dirty = false;
    }

    consumeSuppressedClick() {
      if (!this.suppressClick) return false;
      this.suppressClick = false;
      return true;
    }

    attachPointerEvents() {
      this.element.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        const bounds = this.element.getBoundingClientRect();
        this.activePointerId = event.pointerId;
        this.dragOffsetX = event.clientX - bounds.left;
        this.dragOffsetY = event.clientY - bounds.top;
        this.dragStartX = event.clientX;
        this.dragStartY = event.clientY;
        this.dragged = false;
        this.element.classList.add("dragging");
        this.element.setPointerCapture(event.pointerId);
        this.onDragStart();
      });

      this.element.addEventListener("pointermove", (event) => {
        if (event.pointerId !== this.activePointerId) return;
        this.x = event.clientX - this.dragOffsetX;
        this.bottom = window.innerHeight - (event.clientY - this.dragOffsetY) - this.element.offsetHeight;
        this.dragged ||= Math.hypot(event.clientX - this.dragStartX, event.clientY - this.dragStartY) > 4;
        this.dirty = true;
        this.clamp();
        this.render();
        event.preventDefault();
      });

      const finishDragging = (event) => {
        if (event.pointerId !== this.activePointerId) return;
        if (this.element.hasPointerCapture(event.pointerId)) this.element.releasePointerCapture(event.pointerId);
        this.activePointerId = null;
        if (event.type === "pointercancel") this.onCancel();
        this.element.classList.remove("dragging");
        const acceptedDrop = event.type === "pointerup" && Boolean(this.onDrop());
        this.suppressClick = this.dragged || acceptedDrop;
        setTimeout(() => { this.suppressClick = false; }, 0);
        this.save();
      };

      this.element.addEventListener("pointerup", finishDragging);
      this.element.addEventListener("pointercancel", finishDragging);
    }
  }

  window.CompanionDraggable = PersistentDraggable;

  const petKeys = { "ily:pakkuSandbox": "pakku", "ily:daisyPark": "daisy" };
  const currentRoom = window.ClassroomSeat ? "classroom" : window.PakkuSandbox ? "house" : window.DaisyPark ? "park" : null;
  const visitors = new Map();

  function savedRoom(key, state) {
    // older saves only recorded whether a pet was in its own room.
    if (state.inside) return state.room || (petKeys[key] === "pakku" ? "house" : "park");
    return [0, 1, 2].includes(state.classroomSeat) ? "classroom" : null;
  }

  function announceRoom() {
    if (!currentRoom) return;
    const status = document.getElementById("room-status");
    const present = Object.values(petKeys).filter(name => visitors.get(name)?.inside);
    status.textContent = present.length
      ? present.join(" and ") + (present.length === 1 ? " is" : " are") + " in the " + currentRoom
      : "pakku and daisy are out exploring";
  }

  window.attachPetRoom = (pet, key) => {
    const saved = appStorage.getJson(key, {});
    const location = savedRoom(key, saved);
    const name = petKeys[key];
    pet.cat.hidden = Boolean(location && location !== currentRoom);
    let room = null;
    if (!pet.cat.hidden && currentRoom) {
      if (currentRoom === "classroom") {
        room = new window.ClassroomSeat(pet, key, saved.classroomSeat ?? null, name);
      } else if (currentRoom === "house") {
        room = new window.PakkuSandbox(pet, { storageKey: key, visiting: name === "daisy" });
      } else {
        room = new window.DaisyPark(pet, { storageKey: key, visiting: name === "pakku" });
      }
    }
    visitors.set(name, room);
    announceRoom();
    return room;
  };

  window.dropPet = pet => {
    if (!pet.catDrag.dragged || !pet.sandbox?.drop()) return false;
    announceRoom();
    return true;
  };

  // refresh cached pages when a pet has moved to another room or chair.
  function roomLocations() {
    return Object.keys(petKeys).map(key => {
      const state = appStorage.getJson(key, {});
      const location = savedRoom(key, state);
      return location === "classroom" ? state.classroomSeat : location;
    }).join(",");
  }
  let lastLocations;
  window.addEventListener("pagehide", () => { lastLocations = roomLocations(); });
  window.addEventListener("pageshow", event => {
    if (event.persisted && lastLocations !== roomLocations()) window.location.reload();
  });

  class PixelCompanions {
    constructor() {
      this.house = createButton("pixel-house", "drag the house or select it to make it shake", HOUSE_MARKUP);
      this.cat = createButton("pixel-cat", "drag Pakku or select him to send some love", CAT_MARKUP);
      document.body.append(this.house, this.cat);
      this.updateHouse(window.appSettings.current.house);
      window.addEventListener("app-settings-change", event => this.updateHouse(event.detail.house));

      this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.startedAt = pixelCatStartedAt();
      this.storedCatPosition = readStoredPosition(STORAGE_KEYS.catPosition);
      this.initialCatState = this.calculateInitialCatState();
      this.direction = this.storedCatPosition
        ? (this.storedCatPosition.direction === -1 ? -1 : 1)
        : this.initialCatState.direction;
      this.previousBehavior = "";
      this.previousFrameTime = performance.now();
      this.lastSavedAt = 0;

      this.createDraggables();
      this.attachEvents();
      this.clampAndRender();
      this.sandbox = window.attachPetRoom(this, "ily:pakkuSandbox");
      if (!this.cat.hidden) requestAnimationFrame((frameTime) => this.update(frameTime));
    }

    calculateInitialCatState() {
      const behavior = getPixelCatBehavior(Date.now() - this.startedAt);
      const maximumX = Math.max(EDGE, window.innerWidth - this.cat.offsetWidth - EDGE);
      const travelWidth = maximumX - EDGE;
      const cycleWidth = travelWidth * 2;
      const distance = (behavior.walkingTime / 1000) * CAT_SPEED;
      const cyclePosition = cycleWidth > 0 ? distance % cycleWidth : 0;
      return cyclePosition <= travelWidth
        ? { x: EDGE + cyclePosition, bottom: EDGE, direction: 1 }
        : { x: maximumX - (cyclePosition - travelWidth), bottom: EDGE, direction: -1 };
    }

    createDraggables() {
      this.catDrag = new PersistentDraggable(this.cat, {
        storageKey: STORAGE_KEYS.catPosition,
        storedPosition: this.storedCatPosition,
        initialPosition: this.initialCatState,
        getExtraState: () => ({ direction: this.direction }),
        onDragStart: () => this.sandbox?.beginDrag?.(),
        onCancel: () => this.sandbox?.cancelDrag(),
        onDrop: () => window.dropPet(this),
      });

      this.houseDrag = new PersistentDraggable(this.house, {
        storageKey: STORAGE_KEYS.housePosition,
        initialPosition: {
          x: Math.max(EDGE, window.innerWidth - this.house.offsetWidth - 18),
          bottom: EDGE,
        },
      });
    }

    updateHouse(selection) {
      const house = SettingsModel.HOUSES[selection];
      this.house.dataset.house = selection;
      this.house.querySelector("img").src = house.image;
      this.house.setAttribute("aria-label", `drag the ${house.label} or select it to make it shake`);
      // houses differ in size, so keep a live swap inside the window.
      if (this.houseDrag) {
        this.houseDrag.clamp();
        this.houseDrag.render();
      }
    }

    shakeHouse() {
      this.house.classList.remove("shaking");
      requestAnimationFrame(() => this.house.classList.add("shaking"));
    }

    attachEvents() {
      this.cat.addEventListener("click", () => {
        if (this.catDrag.consumeSuppressedClick()) return;
        releasePixelHearts(this.cat);
      });

      this.house.addEventListener("click", () => {
        if (this.houseDrag.consumeSuppressedClick()) return;
        this.shakeHouse();
        releasePixelHearts(this.house);
      });

      this.house.addEventListener("animationend", (event) => {
        if (event.animationName === "pixelHouseShake") this.house.classList.remove("shaking");
      });

      window.addEventListener("resize", () => this.clampAndRender(true));
      window.addEventListener("pagehide", () => {
        if (!this.cat.hidden && !this.sandbox?.inside) this.catDrag.save();
        this.houseDrag.save();
      });
    }

    clampAndRender(save = false) {
      this.catDrag.clamp();
      this.houseDrag.clamp();
      this.catDrag.render();
      this.houseDrag.render();
      this.cat.style.setProperty("--cat-direction", String(this.direction));
      if (save) {
        if (this.sandbox?.inside) this.sandbox.place();
        else if (!this.cat.hidden) this.catDrag.save();
        this.houseDrag.save();
      }
    }

    moveCatNormally(behavior, frameDuration) {
      if (behavior.name !== "walking" || this.catDrag.isDragging || this.reducedMotion.matches) return;
      const maximumX = this.catDrag.clamp();
      let nextX = this.catDrag.x + this.direction * CAT_SPEED * frameDuration;
      if (nextX >= maximumX) {
        nextX = maximumX;
        this.direction = -1;
      } else if (nextX <= EDGE) {
        nextX = EDGE;
        this.direction = 1;
      }
      this.catDrag.setPosition(nextX, this.catDrag.bottom);
    }

    update(frameTime) {
      const now = Date.now();
      const frameDuration = Math.min(Math.max(frameTime - this.previousFrameTime, 0), 50) / 1000;
      this.previousFrameTime = frameTime;
      const behavior = getPixelCatBehavior(now - this.startedAt);

      if (this.sandbox?.update(frameTime, frameDuration, behavior)) {
        requestAnimationFrame((nextFrameTime) => this.update(nextFrameTime));
        return;
      }

      this.moveCatNormally(behavior, frameDuration);
      this.cat.style.setProperty("--cat-direction", String(this.direction));
      if (behavior.name !== this.previousBehavior) {
        this.cat.dataset.behavior = behavior.name;
        this.previousBehavior = behavior.name;
      }
      if (this.catDrag.dirty && frameTime - this.lastSavedAt >= SAVE_INTERVAL) {
        this.catDrag.save();
        this.lastSavedAt = frameTime;
      }
      requestAnimationFrame((nextFrameTime) => this.update(nextFrameTime));
    }
  }

  let pixelCompanions = null;

  function initializePixelCompanions() {
    if (!isAppAuthenticated()) return null;
    if (!pixelCompanions && !document.querySelector(".pixel-cat, .pixel-house")) {
      pixelCompanions = new PixelCompanions();
    }
    window.initializeDaisy?.();
    return pixelCompanions;
  }

  window.initializePixelCompanions = initializePixelCompanions;
  initializePixelCompanions();
})();
