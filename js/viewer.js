// Image comparison viewer driven by assets/images/manifest.json.
(async function () {
  const site = await window.SITE;
  const man = await getJSON("assets/images/manifest.json");
  const base = "assets/images/";
  const hidden = new Set(site.hidden_methods || []);
  const methods = man.methods.filter((m) => !hidden.has(m.key));
  const label = Object.fromEntries(methods.map((m) => [m.key, m.label]));
  const BB_NAMES = { tgs6: "TokenGS", ds6: "DepthSplat", rsi6: "ReSplat (init)", rsr6: "ReSplat (refined)", dsb: "DepthSplat", tokengs: "TokenGS" };

  const st = { bb: null, si: 0, ti: 0, left: site.default_pair[0], right: site.default_pair[1], curatedOnly: false };
  const root = $("#cmp"), imL = $("#cmp-left"), imR = $("#cmp-right"), selL = $("#sel-left"), selR = $("#sel-right");
  const slider = makeSlider(root);

  const scenes = () => {
    const all = man.backbones[st.bb].scenes;
    return st.curatedOnly ? all.filter((s) => s.pick !== "random") : all;
  };
  const cur = () => { const s = scenes()[st.si]; return { s, t: s.targets[st.ti] }; };

  function fillSelect(sel, avail, val) {
    sel.innerHTML = "";
    for (const m of methods) if (avail.includes(m.key)) sel.append(el("option", { value: m.key, text: m.label }));
    sel.value = avail.includes(val) ? val : avail[0];
    return sel.value;
  }
  function badge(t, k) {
    const m = t.metrics[k];
    if (!m) return k === "gt" ? "reference" : "";
    let s = `<b>${m.psnr.toFixed(2)}</b> dB`;
    if (m.lpips != null) s += ` · LPIPS <b>${m.lpips.toFixed(3)}</b>`;
    return s;
  }
  function show() {
    const { s, t } = cur();
    if (zm.scene !== s.id) { zm.scene = s.id; resetZoom(); }        // keep the zoom across methods and backbone tabs
    const avail = methods.map((m) => m.key).filter((k) => t.images[k]);
    st.left = fillSelect(selL, avail, st.left);
    st.right = fillSelect(selR, avail, st.right);
    imL.src = base + t.images[st.left];
    imR.src = base + t.images[st.right];
    addLabels(root, label[st.left], label[st.right]);
    $("#badge-left").innerHTML = badge(t, st.left);
    $("#badge-right").innerHTML = badge(t, st.right);
    $("#t-label").textContent = s.targets.length > 1 ? `scene ${s.short} · view ${t.target} (${st.ti + 1}/${s.targets.length})`
                                                     : `scene ${st.si + 1}/${scenes().length} · ${s.short}, frame ${t.target}`;
    document.querySelectorAll(".thumbs .th").forEach((th, i) => th.classList.toggle("on", i === st.si));
  }
  function buildThumbs() {
    const box = $("#thumbs");
    box.innerHTML = "";
    scenes().forEach((s, i) => {
      const th = el("div", { class: "th", title: s.id, onclick: () => { st.si = i; st.ti = 0; show(); } },
        [el("img", { src: base + s.targets[0].images.ours, loading: "lazy" }), s.pick === "random" ? el("span", { class: "tag rnd", text: "random" }) : null]);
      box.append(th);
    });
  }
  function setBB(bb) {
    // keep the same scene + view when switching backbone (the picks share views across backbones)
    const prev = st.bb ? cur() : null;
    st.bb = bb; st.si = 0; st.ti = 0;
    if (prev) {
      const j = scenes().findIndex((x) => x.id === prev.s.id);
      if (j >= 0) { st.si = j; const k = scenes()[j].targets.findIndex((x) => x.target === prev.t.target); st.ti = Math.max(0, k); }
    }
    // 12-08 picks: the same scenes and views on every backbone tab (tools/export_bb_picks.py)
    const CAP = {
      tgs6: "DL3DV-140 test scenes, TokenGS renders from 6 input views (448×256). Sample&Fuse, NeRFLiX, MaRINeR and IBGS were trained on TokenGS renders of other scenes.",
      ds6: "DL3DV-140 test scenes, DepthSplat renders from 6 input views (448×256). No enhancer saw DepthSplat renders in training.",
      rsi6: "DL3DV-140 test scenes, ReSplat renders before refinement, from 6 input views (448×256). No enhancer saw ReSplat renders in training.",
      rsr6: "DL3DV-140 test scenes, ReSplat renders after its 4 refinement steps, from 6 input views (448×256). No enhancer saw ReSplat renders in training.",
      dsb: "DL3DV-140 test scenes, DepthSplat renders from 6 input views (448×256). No enhancer saw DepthSplat renders in training.",
      tokengs: "DL3DV-140 test scenes, TokenGS renders from 6 input views (448×256)." };
    $("#cmp-bb-caption").textContent = CAP[bb] || "";
    document.querySelectorAll("#bb-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.bb === bb));
    buildThumbs(); show();
  }

  const bbs = Object.keys(man.backbones);
  for (const bb of bbs) $("#bb-tabs").append(el("button", { "data-bb": bb, text: BB_NAMES[bb] || bb, onclick: () => setBB(bb) }));
  if (bbs.length < 2) $("#bb-tabs").style.display = "none";

  selL.onchange = () => { st.left = selL.value; show(); };
  selR.onchange = () => { st.right = selR.value; show(); };
  const step = (ds, dt) => {
    const n = scenes().length;
    if (ds) { st.si = (st.si + ds + n) % n; st.ti = 0; }
    if (dt) { const m = cur().s.targets.length; st.ti = (st.ti + dt + m) % m; }
    show();
  };
  $("#prev-t").onclick = () => step(0, -1);
  $("#next-t").onclick = () => step(0, 1);
  $("#only-curated").onchange = (e) => { st.curatedOnly = e.target.checked; st.si = 0; st.ti = 0; buildThumbs(); show(); };
  if (!man.backbones[bbs[0]].scenes.some((s) => s.pick === "random")) $("#only-curated").parentElement.style.display = "none";
  if (bbs.every((b) => man.backbones[b].scenes.every((s) => s.targets.length === 1))) {     // one view per scene: no view stepping
    $("#prev-t").style.display = "none"; $("#next-t").style.display = "none";
  }


  // Scroll / pinch to zoom (1x-8x) about the cursor, both images in sync; while zoomed, drag to pan (the divider then
  // moves from its handle only); double-click or 0 resets. From 2x the 448x256 images show their pixels unsmoothed.
  const zm = { z: 1, x: 0, y: 0, pan: null, scene: null, used: false };
  // overlay pill: "Scroll to zoom" until the first zoom; while zoomed, the level and how to pan / reset
  const zhint = el("div", { class: "zoom-hint" });
  root.append(zhint);
  const ICON = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 10l4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  function drawHint() {
    if (zm.z > 1) zhint.innerHTML = `${ICON}<span>${zm.z.toFixed(1)}× · drag to pan · double-click to reset</span>`;
    else zhint.innerHTML = `${ICON}<span>Scroll to zoom</span>`;
    zhint.classList.toggle("off", zm.z === 1 && zm.used);
  }
  function applyZoom() {
    const r = root.getBoundingClientRect();
    zm.x = Math.min(0, Math.max(r.width * (1 - zm.z), zm.x));
    zm.y = Math.min(0, Math.max(r.height * (1 - zm.z), zm.y));
    for (const im of [imL, imR]) {
      im.style.transformOrigin = "0 0";
      im.style.transform = zm.z > 1 ? `translate(${zm.x}px, ${zm.y}px) scale(${zm.z})` : "";
      im.style.imageRendering = zm.z >= 2 ? "pixelated" : "";
    }
    root.style.cursor = zm.z > 1 ? (zm.pan ? "grabbing" : "grab") : "";
    if (zm.z > 1) zm.used = true;
    drawHint();
  }
  function resetZoom() { zm.z = 1; zm.x = zm.y = 0; zm.pan = null; applyZoom(); }
  root.addEventListener("wheel", (e) => {
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002));           // ctrlKey: trackpad pinch
    if (zm.z === 1 && f <= 1) return;                                      // at 1x, scrolling down scrolls the page
    e.preventDefault();
    const z = Math.min(8, Math.max(1, zm.z * f)), r = root.getBoundingClientRect();
    const cx = e.clientX - r.left, cy = e.clientY - r.top;
    zm.x = cx - (cx - zm.x) * z / zm.z; zm.y = cy - (cy - zm.y) * z / zm.z; zm.z = z;
    applyZoom();
  }, { passive: false });
  const nearHandle = (e) => { const r = root.getBoundingClientRect(); return Math.abs(e.clientX - r.left - slider.get() * r.width) < 22; };
  root.addEventListener("pointerdown", (e) => {                            // capture: runs before the slider's handler
    if (zm.z === 1 || nearHandle(e)) return;
    e.stopImmediatePropagation();
    zm.pan = { x: e.clientX - zm.x, y: e.clientY - zm.y };
    root.setPointerCapture(e.pointerId);
    applyZoom();
  }, true);
  root.addEventListener("pointermove", (e) => { if (zm.pan) { zm.x = e.clientX - zm.pan.x; zm.y = e.clientY - zm.pan.y; applyZoom(); } });
  root.addEventListener("pointerup", () => { if (zm.pan) { zm.pan = null; applyZoom(); } });
  root.addEventListener("dblclick", resetZoom);
  window.addEventListener("resize", applyZoom);

  let inView = false;
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; }).observe(root);
  document.addEventListener("keydown", (e) => {
    if (!inView || e.target.tagName === "SELECT") return;
    if (e.key === "ArrowRight") step(1, 0); else if (e.key === "ArrowLeft") step(-1, 0);
    else if (e.key === "ArrowDown") step(0, 1); else if (e.key === "ArrowUp") step(0, -1);
    else if (e.key === "0") resetZoom();
    else if (/^[1-9]$/.test(e.key)) {
      const avail = [...selR.options].map((o) => o.value), k = avail[+e.key - 1];
      if (k) { st.right = k; show(); }
    } else return;
    e.preventDefault();
  });

  setBB(bbs[0]);
})();
