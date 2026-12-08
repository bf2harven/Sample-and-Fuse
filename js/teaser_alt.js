// Teaser candidates (12-07): index_teaser_a/b/c.html. Each page has one of #teaser-a / #teaser-b / #teaser-c.
(function () {
  // A: autoplaying render | Sample&Fuse video (assets/teaser_alt/pair.mp4); nothing to script beyond autoplay.
  const a = document.querySelector("#teaser-a video");
  if (a) a.play().catch(() => {});

  // B: one large wipe that sweeps on its own; hover/drag takes over, leaving resumes the sweep.
  const b = document.getElementById("teaser-b");
  if (b) {
    const SCENES = [   // 4K set, the 4 scenes with the largest gain over the render on their median target
      { id: "0a1b7c20a9", t: "000003" }, { id: "032dee9fb0", t: "000007" },
      { id: "0a485338bb", t: "000004" }, { id: "06da796666", t: "000003" },
    ];
    const cmp = b.querySelector(".cmp");
    const [left, right] = cmp.querySelectorAll("img");
    const wrap = cmp.querySelector(".cmp-right-wrap");
    const handle = cmp.querySelector(".cmp-handle");
    const thumbs = b.querySelector(".wipe-thumbs");
    let cur = 0, manual = false, resumeAt = 0, t0 = performance.now(), sweeps = 0, lastSide = 1;
    const set = (x) => {                       // x in [0, 1]: the divider's position
      wrap.style.clipPath = `inset(0 0 0 ${x * 100}%)`;
      handle.style.left = `${x * 100}%`;
    };
    const show = (i) => {
      cur = i;
      const s = SCENES[i];
      left.src = `assets/hires/4k/${s.id}/${s.t}_render.webp`;
      right.src = `assets/hires/4k/${s.id}/${s.t}_ours.webp`;
      thumbs.querySelectorAll("img").forEach((im, j) => im.classList.toggle("on", j === i));
    };
    SCENES.forEach((s, i) => {
      const im = document.createElement("img");
      im.src = `assets/hires/4k/${s.id}/thumb.webp`;
      im.addEventListener("click", () => { show(i); sweeps = 0; });
      thumbs.append(im);
    });
    const fromEvent = (e) => {
      const r = cmp.getBoundingClientRect();
      return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    };
    cmp.addEventListener("pointermove", (e) => { manual = true; set(fromEvent(e)); });
    cmp.addEventListener("pointerdown", (e) => { manual = true; set(fromEvent(e)); });
    cmp.addEventListener("pointerleave", () => { manual = false; resumeAt = performance.now() + 1200; t0 = resumeAt; });
    const PERIOD = 7000;                       // ms per full left-right-left sweep
    const tick = (now) => {
      if (!manual && now >= resumeAt) {
        const ph = ((now - t0) % PERIOD) / PERIOD;
        const x = 0.5 + 0.38 * Math.sin(2 * Math.PI * ph);
        set(x);
        const side = Math.sign(Math.sin(2 * Math.PI * ph));
        if (side > 0 && lastSide < 0 && ++sweeps >= 2) { show((cur + 1) % SCENES.length); sweeps = 0; }  // next scene
        lastSide = side;
      }
      requestAnimationFrame(tick);
    };
    show(0);
    set(0.5);
    requestAnimationFrame(tick);
  }
})();
