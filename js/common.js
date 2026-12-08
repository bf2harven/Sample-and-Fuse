// Shared helpers: header/footer from site.json, generic split slider.
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const c of [].concat(kids)) if (c != null) e.append(c);
  return e;
};
// Data comes from assets/data.js (window.PAGE_DATA) so the page works from file:// without a server.
const getJSON = (u) => {
  const d = window.PAGE_DATA && window.PAGE_DATA[u];
  return d ? Promise.resolve(d) : Promise.reject(new Error("missing " + u + " (run tools/build_data_js.py)"));
};

// Split slider: root contains <img left>, .cmp-right-wrap (clipped) and .cmp-handle. onMove(frac) optional.
function makeSlider(root, opts = {}) {
  const wrap = root.querySelector(".cmp-right-wrap"), handle = root.querySelector(".cmp-handle");
  let frac = 0.5, drag = false;
  const set = (f) => {
    frac = Math.min(1, Math.max(0, f));
    wrap.style.clipPath = `inset(0 0 0 ${frac * 100}%)`;
    handle.style.left = `${frac * 100}%`;
    opts.onMove && opts.onMove(frac);
  };
  const fromEv = (e) => { const r = root.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  root.addEventListener("pointerdown", (e) => { drag = true; root.setPointerCapture(e.pointerId); set(fromEv(e)); });
  root.addEventListener("pointermove", (e) => { if (drag || opts.hover) set(fromEv(e)); });
  root.addEventListener("pointerup", () => { drag = false; });
  set(0.5);
  return { set, get: () => frac };
}

function addLabels(root, l, r) {
  root.querySelectorAll(".lbl").forEach((x) => x.remove());
  root.append(el("span", { class: "lbl l", text: l }), el("span", { class: "lbl r", text: r }));
}

async function renderHeader(site) {
  $("#title").textContent = site.title;
  document.title = site.short;
  $("#authors").append(...site.authors.map((a) => {
    const name = a.url ? el("a", { href: a.url, text: a.name }) : document.createTextNode(a.name);
    return el("span", {}, [name, el("sup", { text: a.aff.join(",") + (a.mark ? "," + a.mark : "") })]);
  }));
  $("#affils").append(...site.affiliations.map((f) => el("span", {}, [el("sup", { text: f.id }), " " + f.name])));
  $("#notes").append(...(site.notes || []).map((n) => el("span", {}, [el("sup", { text: n.mark }), n.text])));
  $("#links").append(...site.links.map((l) => el("a", { href: l.url || "#", class: l.url ? "" : "disabled", text: l.label })));
  $("#bib").textContent = site.bibtex;

  // teaser sliders
  for (const t of site.teaser) {
    const cmp = el("div", { class: "cmp" }, [
      el("img", { src: `assets/teaser/${t.img}_render.webp`, draggable: "false" }),
      el("div", { class: "cmp-right-wrap" }, [el("img", { src: `assets/teaser/${t.img}_out.webp`, draggable: "false" })]),
      el("div", { class: "cmp-handle" }, [el("span")]),
    ]);
    addLabels(cmp, "TokenGS render", "Sample&Fuse");
    makeSlider(cmp, { hover: true });
    $("#teaser-grid").append(el("figure", {}, [cmp, el("figcaption", {}, [
      el("span", { text: `${t.render[0].toFixed(1)} dB / ${t.render[1].toFixed(3)}` }),
      el("span", { text: t.caption }),
      el("span", { html: `<b>${t.ours[0].toFixed(1)} dB / ${t.ours[1].toFixed(3)}</b>` }),
    ])]));
  }

  // results table: pick a backbone and an input-view count (numbers and best/second marks from the paper)
  const R = site.results;
  if (!R) return;
  const st = { bb: R.default.backbone, v: R.default.views };
  const group = (root, items, key) => {
    for (const [val, label] of items) root.append(el("button", { "data-v": val, text: label, onclick: () => { st[key] = val; draw(); } }));
  };
  group($("#res-bb"), R.backbones.map((b) => [b.id, b.name]), "bb");
  group($("#res-v"), R.views.map((v) => [v, `${v} views`]), "v");
  const fmt = ([v, rank]) => rank === 1 ? `<b>${v}</b>` : rank === 2 ? `<u>${v}</u>` : v;
  function draw() {
    $("#res-bb").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === st.bb));
    $("#res-v").querySelectorAll("button").forEach((b) => b.classList.toggle("on", +b.dataset.v === st.v));
    const bb = R.backbones.find((b) => b.id === st.bb), vi = R.views.indexOf(st.v);
    const tb = $("#res-table");
    const cls = (i) => (i === 4 ? "cost cost-first" : i === 5 ? "cost" : "");
    tb.replaceChildren(el("tr", {}, ["Method", "PSNR ↑", "SSIM ↑", "LPIPS ↓", "Time (ms)", "Memory (GB)"].map((h, i) => el("th", { class: cls(i), text: h }))));
    for (const m of R.methods) {
      const cells = bb.rows[m.id][vi];
      tb.append(el("tr", { class: m.id === "method" ? "ours" : "" }, [
        el("td", { html: m.name.replace("&", "&amp;") + (m.mark ? `<sup>${m.mark}</sup>` : "") }),
        ...cells.map((c) => el("td", { html: fmt(c) })),
        ...m.cost.map((c, i) => el("td", { class: cls(4 + i), text: c })),
      ]));
    }
    const unseen = bb.id === "tgs" ? "" : ` No enhancer saw ${bb.name.replace(/ \(.*/, "")} renders in training.`;
    const idx = st.v >= 12 ? ` 12 and 24 views use YoNoSplat's evaluation index${bb.id === "tgs" ? "; TokenGS uses its 6-view checkpoint" : ""}.` : "";
    $("#res-caption").innerHTML =
      `DL3DV-140, ${bb.name} renders (${bb.note}), ${st.v} input views (mean spacing ${R.spacing[vi]} frames).${unseen}${idx} ` +
      `<b>Bold</b>: best, <u>underlined</u>: second best among the enhancers (ULR excluded). ` +
      `§: retrained on TokenGS renders, as Sample&amp;Fuse; ‡: official weights; ◇: training data include some DL3DV-140 test scenes. ` +
      `Time and memory: overhead per target above the backbone, measured with TokenGS at 6 views on one H100.`;
  }
  draw();
}

window.SITE = getJSON("site.json").then((s) => { renderHeader(s); return s; });

// dark / light toggle (dark default)
(function () {
  const b = document.getElementById("theme-toggle");
  if (!b) return;
  const root = document.documentElement;
  const label = () => { b.textContent = root.dataset.theme === "light" ? "☾ Dark" : "☀ Light"; };
  b.addEventListener("click", () => {
    if (root.dataset.theme === "light") delete root.dataset.theme; else root.dataset.theme = "light";
    try { localStorage.setItem("theme", root.dataset.theme || "dark"); } catch (e) {}
    label();
  });
  label();
})();
