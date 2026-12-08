// High-resolution viewer: split slider over full-res frames with synced wheel-zoom and drag-pan.
// Drag near the divider moves it; drag elsewhere pans. Double-click resets the zoom.
(async function () {
  const site = await window.SITE;
  let man;
  try { man = await getJSON("assets/hires/manifest.json"); } catch (e) { return; }
  const sets = Object.keys(man.sets || {});
  if (!sets.length) return;
  const hidden = new Set(site.hidden_methods || []);
  const label = Object.fromEntries(man.methods.map((m) => [m.key, m.label]));
  const base = "assets/hires/";

  const root = $("#hires-root");
  root.innerHTML = "";
  const selL = el("select"), selR = el("select");
  const imL = el("img", { draggable: "false" }), imR = el("img", { draggable: "false" });
  const layerL = el("div", { class: "hr-layer" }, [imL]);
  const layerR = el("div", { class: "hr-layer" }, [imR]);
  const wrapR = el("div", { class: "cmp-right-wrap" }, [layerR]);
  const handle = el("div", { class: "cmp-handle" }, [el("span")]);
  const stage = el("div", { class: "cmp hr-stage" }, [layerL, wrapR, handle]);
  const bL = el("span", { class: "badge" }), bR = el("span", { class: "badge" });
  const tabs = el("div", { class: "tabs" });
  const strip = el("div", { class: "thumbs" });
  const zoomLbl = el("span", { class: "badge" });
  root.append(
    tabs,
    el("div", { class: "cmp-controls" }, [el("label", {}, ["Left ", selL]), bL, el("span", { class: "spacer" }), bR, el("label", {}, ["Right ", selR])]),
    stage,
    el("div", { class: "cmp-nav" }, [el("span", { class: "hint", text: "Scroll to zoom, drag to pan, drag the divider to compare, double-click to reset." }), el("span", { class: "spacer" }), zoomLbl]),
    strip,
    el("p", { class: "caption", id: "hr-caption" }),
  );

  const DEFAULT_SCENE = "0bfdd020cf";   // default 4K scene: the Washington statue
  for (const k of sets) {   // put the default scene first in the strip (and so shown first)
    const sc = man.sets[k].scenes, i = sc.findIndex((s) => s.short === DEFAULT_SCENE);
    if (i > 0) sc.unshift(...sc.splice(i, 1));
  }
  const st = { set: sets[0], si: 0, left: site.default_pair[0], right: site.default_pair[1], frac: 0.5, z: 1, x: 0, y: 0 };
  const cur = () => man.sets[st.set].scenes[st.si];

  function apply() {
    const tf = `translate(${st.x}px, ${st.y}px) scale(${st.z})`;
    layerL.style.transform = layerR.style.transform = tf;
    wrapR.style.clipPath = `inset(0 0 0 ${st.frac * 100}%)`;
    handle.style.left = `${st.frac * 100}%`;
    zoomLbl.textContent = `${st.z.toFixed(1)}×`;
    stage.classList.toggle("pixel", st.z >= 3);
  }
  function clampPan() {
    const r = stage.getBoundingClientRect();
    st.x = Math.min(0, Math.max(r.width * (1 - st.z), st.x));
    st.y = Math.min(0, Math.max(r.height * (1 - st.z), st.y));
  }
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = stage.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const nz = Math.min(16, Math.max(1, st.z * Math.exp(-e.deltaY * 0.0025)));
    st.x = px - ((px - st.x) * nz) / st.z; st.y = py - ((py - st.y) * nz) / st.z; st.z = nz;
    clampPan(); apply();
  }, { passive: false });
  let mode = null, last = null;
  stage.addEventListener("pointerdown", (e) => {
    const r = stage.getBoundingClientRect();
    mode = Math.abs(e.clientX - (r.left + st.frac * r.width)) < 24 || st.z === 1 ? "split" : "pan";
    last = [e.clientX, e.clientY];
    stage.setPointerCapture(e.pointerId);
    if (mode === "split") { st.frac = (e.clientX - r.left) / r.width; apply(); }
  });
  stage.addEventListener("pointermove", (e) => {
    if (!mode) return;
    const r = stage.getBoundingClientRect();
    if (mode === "split") st.frac = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    else { st.x += e.clientX - last[0]; st.y += e.clientY - last[1]; clampPan(); }
    last = [e.clientX, e.clientY]; apply();
  });
  stage.addEventListener("pointerup", () => { mode = null; });
  stage.addEventListener("dblclick", () => { st.z = 1; st.x = st.y = 0; apply(); });

  function fill(sel, avail, val) {
    sel.innerHTML = "";
    for (const m of man.methods) if (avail.includes(m.key) && !hidden.has(m.key)) sel.append(el("option", { value: m.key, text: m.label }));
    sel.value = avail.includes(val) ? val : sel.options[0].value;
    return sel.value;
  }
  const badge = (t, k) => { const m = t.metrics && t.metrics[k]; return m ? `<b>${m.psnr.toFixed(2)}</b> dB` + (m.lpips != null ? ` · LPIPS <b>${m.lpips.toFixed(3)}</b>` : "") : (k === "gt" ? "reference" : ""); };
  function show() {
    const s = cur(), t = s.targets[0];
    const avail = Object.keys(t.images);
    st.left = fill(selL, avail, st.left); st.right = fill(selR, avail, st.right);
    imL.src = base + t.images[st.left]; imR.src = base + t.images[st.right];
    stage.style.aspectRatio = `${t.size[0]} / ${t.size[1]}`;
    addLabels(stage, label[st.left], label[st.right]);
    bL.innerHTML = badge(t, st.left); bR.innerHTML = badge(t, st.right);
    $("#hr-caption").textContent = man.sets[st.set].caption || "";
    strip.querySelectorAll(".th").forEach((th, i) => th.classList.toggle("on", i === st.si));
    apply();
  }
  function setSet(k) {
    st.set = k; st.si = 0; st.z = 1; st.x = st.y = 0;
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.k === k));
    strip.innerHTML = "";
    man.sets[k].scenes.forEach((s, i) => strip.append(el("div", { class: "th", onclick: () => { st.si = i; st.z = 1; st.x = st.y = 0; show(); } },
      [el("img", { src: base + (s.thumb || s.targets[0].images.gt), loading: "lazy" })])));
    show();
  }
  for (const k of sets) tabs.append(el("button", { "data-k": k, text: man.sets[k].name || k, onclick: () => setSet(k) }));
  if (sets.length < 2) tabs.style.display = "none";
  selL.onchange = () => { st.left = selL.value; show(); };
  selR.onchange = () => { st.right = selR.value; show(); };
  setSet(sets[0]);
})();
