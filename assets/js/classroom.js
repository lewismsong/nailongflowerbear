(() => {
  "use strict";

  const room = document.getElementById("classroom");
  // stinky has the middle chair. retain the original outer seat numbers for saved games.
  const chairs = { 0: .196, 2: .804 };
  const students = new Map();

  function arrange() {
    for (const student of students.values()) student.place();
  }

  window.addEventListener("scroll", arrange, { passive: true });
  window.addEventListener("load", arrange);
  if (window.ResizeObserver) new ResizeObserver(arrange).observe(room);
  document.fonts?.ready.then(arrange);

  window.ClassroomSeat = class {
    constructor(pet, key, seat, name) {
      this.pet = pet;
      this.key = key;
      this.name = name;
      this.roamingLabel = pet.cat.getAttribute("aria-label");
      this.seat = null;
      students.set(key, this);
      if (seat !== null) {
        const previous = seat;
        if (seat === 1) {
          const other = name === "pakku" ? "ily:daisyPark" : "ily:pakkuSandbox";
          seat = appStorage.getJson(other, {}).classroomSeat === 0 ? 2 : 0;
        }
        this.sit(chairs[seat]);
        if (this.seat !== previous) this.save();
      }
    }

    get inside() { return this.seat !== null; }

    sit(x) {
      // choose the closest free front-row chair, even on a drop over the back row.
      const available = [0, 2].filter(index =>
        ![...students.values()].some(student => student !== this && student.seat === index));
      this.seat = available.sort((a, b) => Math.abs(chairs[a] - x) - Math.abs(chairs[b] - x))[0];
      this.pet.cat.dataset.behavior = "sitting";
      this.pet.cat.setAttribute("aria-label", this.name + " in class, drag to another chair or out to explore");
      this.place();
    }

    place() {
      if (!this.inside || this.pet.catDrag.isDragging) return;
      const r = room.getBoundingClientRect();
      const size = r.width * .16;
      const { cat, catDrag } = this.pet;
      cat.style.width = cat.style.height = size + "px";
      cat.style.setProperty("--cat-direction", this.seat === 2 ? "-1" : "1");
      catDrag.x = r.left + chairs[this.seat] * r.width - size / 2;
      catDrag.bottom = window.innerHeight - (r.top + r.height * .863 + size * .09);
      catDrag.render();
    }

    cancelDrag() { this.place(); }
    update() { return this.inside; }

    drop() {
      const { cat, catDrag } = this.pet;
      const c = cat.getBoundingClientRect();
      const r = room.getBoundingClientRect();
      const x = (c.left + c.width / 2 - r.left) / r.width;
      const y = (c.top + c.height / 2 - r.top) / r.height;
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
        this.sit(x);
      } else {
        if (!this.inside) return false;
        this.seat = null;
        cat.style.width = cat.style.height = "";
        cat.setAttribute("aria-label", this.roamingLabel);
        this.pet.previousBehavior = "";
        catDrag.setPosition(c.left + (c.width - cat.offsetWidth) / 2, 8);
      }
      this.save();
      return true;
    }

    save() {
      appStorage.setJson(this.key, { inside: false, classroomSeat: this.seat });
    }
  };
})();
