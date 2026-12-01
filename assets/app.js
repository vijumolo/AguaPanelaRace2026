/* Aguapanela Race 2026 · TCT — aplicación de resultados y diplomas */
(() => {
  "use strict";

  const D = window.APP_DATA;
  if (!D) return;

  /* pdf.js: se usa para renderizar la pagina original del PDF oficial de TCT.
     El bundle expone el global como "pdfjsLib" (build legacy) o como
     "pdfjs-dist/build/pdf" (build moderno). */
  const PDFJS = window.pdfjsLib || window["pdfjs-dist/build/pdf"];
  if (PDFJS && PDFJS.GlobalWorkerOptions) {
    PDFJS.GlobalWorkerOptions.workerSrc = "assets/vendor/pdf.worker.min.js";
  }

  const EV = D.events;
  const RESULTS = D.results;
  const ATHLETES = D.athletes;
  const byId = new Map(RESULTS.map(r => [r.id, r]));
  const athleteByKey = new Map(ATHLETES.map(a => [a.key, a]));
  const PAGE = 40;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const norm = (s = "") => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const keyOf = (s = "") => norm(s).replace(/[^a-z0-9]+/g, "");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cityLabel = c => (!c || c === "No registra") ? "Sin ciudad" : c;
  const dispTime = t => String(t || "").replace(/^0:/, "").replace(/^0(?=\d:)/, "");

  const state = {
    q: "",
    day: "all",
    sport: "all",
    cat: "all",
    gender: "all",
    city: "all",
    status: "all",
    sort: "pos",
    page: 1
  };

  const sportMeta = {
    cri: { tag: "tag-cri", icon: "i-clock" },
    mtb: { tag: "tag-mtb", icon: "i-mountain" },
    run: { tag: "tag-run", icon: "i-mountain" }
  };

  const dateFor = sport => sport === "cri" ? "28.11.2026" : "29.11.2026";
  const dayLabel = sport => sport === "cri" ? "Sábado 28 · noche" : "Domingo 29";

  /* ---------------- Stats & event cards ---------------- */
  function initSummary() {
    const finishers = RESULTS.filter(r => r.status === "FIN");
    $("#stat-participations").textContent = RESULTS.length;
    $("#stat-athletes").textContent = ATHLETES.length;
    $("#stat-finishers").textContent = finishers.length;

    const grid = $("#event-grid");
    const order = ["cri", "mtb", "run"];
    grid.innerHTML = order.map((id, i) => {
      const ev = EV[id];
      const list = RESULTS.filter(r => r.sport === id && r.status === "FIN");
      const best = list.reduce((a, b) => (!a || b.ms < a.ms ? b : a), null);
      const distances = id === "cri" ? "1 km · contrarreloj" : id === "mtb" ? "38 km · 27 km · 12 km" : "21 km · 14 km · 7 km";
      return `
        <article class="event-card ${id === "cri" ? "is-dark" : ""}">
          <span class="event-num" aria-hidden="true">0${i + 1}</span>
          <div class="event-top">
            <span class="event-date">${dayLabel(id)}</span>
            <span class="event-icon"><svg class="ic"><use href="#i-${id === "cri" ? "clock" : "mountain"}"/></svg></span>
          </div>
          <h3>${esc(ev.label)}<small>${esc(ev.name)}</small></h3>
          <p class="event-dist">${distances}</p>
          ${best ? `<div class="event-best">
            <span>Mejor tiempo</span>
            <strong>${esc(best.name)}</strong>
            <b>${esc(best.time)}</b>
          </div>` : ""}
          <button type="button" class="event-link" data-jump-sport="${id}">Ver resultados <svg class="ic"><use href="#i-arrow"/></svg></button>
        </article>`;
    }).join("");
  }

  /* ---------------- Filters ---------------- */
  function sportOptions() {
    const sel = $("#f-sport");
    sel.innerHTML = `<option value="all">Todas las pruebas</option>` +
      Object.values(EV).map(ev => `<option value="${ev.id}">${esc(ev.label)}</option>`).join("");
  }

  function availableCategories() {
    return D.categories.filter(cat => {
      const rows = RESULTS.filter(r => r.category === cat);
      if (!rows.length) return false;
      if (state.day !== "all" && !rows.some(r => String(r.day) === state.day)) return false;
      if (state.sport !== "all" && !rows.some(r => r.sport === state.sport)) return false;
      return true;
    });
  }

  function renderCategoryOptions() {
    const sel = $("#f-cat");
    const cats = availableCategories();
    if (state.cat !== "all" && !cats.includes(state.cat)) state.cat = "all";
    sel.innerHTML = `<option value="all">Todas</option>` +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    sel.value = state.cat;
  }

  function initCityOptions() {
    const cities = Array.from(new Set(RESULTS.map(r => r.city))).sort((a, b) => {
      if (a === "No registra") return 1;
      if (b === "No registra") return -1;
      return a.localeCompare(b, "es");
    });
    $("#f-city").innerHTML = `<option value="all">Todas</option>` +
      cities.map(c => `<option value="${esc(c)}">${esc(cityLabel(c))}</option>`).join("");
  }

  function updateGenderOptions() {
    const opt = $("#f-gender option[value='X']");
    if (!opt) {
      const o = document.createElement("option");
      o.value = "X"; o.textContent = "Mixta / no especifica";
      $("#f-gender").appendChild(o);
    }
  }

  function matches(r) {
    if (state.day !== "all" && String(r.day) !== state.day) return false;
    if (state.sport !== "all" && r.sport !== state.sport) return false;
    if (state.cat !== "all" && r.category !== state.cat) return false;
    if (state.gender !== "all") {
      if (state.gender === "X" ? r.gender !== "" : r.gender !== state.gender) return false;
    }
    if (state.city !== "all" && r.city !== state.city) return false;
    if (state.status !== "all" && r.status !== state.status) return false;
    if (state.q) {
      const q = norm(state.q);
      const digits = q.replace(/\D/g, "");
      const isNum = digits.length > 0 && digits.length === q.replace(/\s/g, "").length;
      if (isNum) {
        if (!String(r.dorsal).includes(digits)) return false;
      } else {
        const hay = norm([r.name, r.city, r.category, r.rawCategory, EV[r.sport].label, r.dorsal].join(" "));
        if (!hay.includes(q)) return false;
      }
    }
    return true;
  }

  function filtered() {
    const list = RESULTS.filter(matches);
    const statusRank = r => r.status === "FIN" ? 0 : 1;
    const cmp = {
      pos: (a, b) => statusRank(a) - statusRank(b) || (a.pos || 9999) - (b.pos || 9999) || a.sport.localeCompare(b.sport) || (a.dorsal - b.dorsal),
      time: (a, b) => statusRank(a) - statusRank(b) || (a.ms || Infinity) - (b.ms || Infinity) || a.name.localeCompare(b.name, "es"),
      name: (a, b) => a.name.localeCompare(b.name, "es"),
      dorsal: (a, b) => a.dorsal - b.dorsal
    }[state.sort];
    return list.sort(cmp);
  }

  function posText(r) {
    if (r.status !== "FIN") return `<span class="status status-${r.status.toLowerCase()}">${r.status}</span>`;
    return `<b>${r.pos}</b>${r.posCat ? `<small>/ ${r.posCat}</small>` : ""}`;
  }

  function rowHTML(r) {
    const tag = sportMeta[r.sport].tag;
    const diff = r.diff || (r.ritmo ? r.ritmo : r.vel);
    const timeBlock = r.status === "FIN"
      ? `<b>${esc(dispTime(r.time))}</b><span class="${r.diff ? "is-diff" : ""}">${esc(diff || "—")}</span>`
      : `<b>—</b><span class="status status-${r.status.toLowerCase()}">${r.status}</span>`;
    return `
      <article class="result" data-athlete="${esc(keyOf(r.name))}" tabindex="0" role="button" aria-label="Ver ficha de ${esc(r.name)}">
        <div class="r-pos ${r.status !== "FIN" ? "is-none" : ""}">${posText(r)}</div>
        <div class="r-athlete">
          <span class="r-name">${esc(r.name)}</span>
          <span class="r-meta"><span>#${r.dorsal}</span><span class="dot-sep"></span><span>${esc(cityLabel(r.city))}</span></span>
        </div>
        <div class="r-event">
          <span class="tag ${tag}">${esc(EV[r.sport].short)}</span>
          <span class="r-cat">${esc(r.category)}</span>
        </div>
        <div class="r-time">${timeBlock}</div>
        <div class="r-actions">
          ${r.sport === "cri" ? "" : `<button type="button" class="dip-btn" data-diploma="${esc(r.id)}" aria-label="Ver diploma de ${esc(r.name)}"><svg class="ic"><use href="#i-medal"/></svg><span>Diploma</span></button>`}
        </div>
      </article>`;
  }

  function renderChips() {
    const chips = [];
    if (state.q) chips.push(["q", `“${state.q}”`]);
    if (state.day !== "all") chips.push(["day", state.day === "1" ? "28 nov" : "29 nov"]);
    if (state.sport !== "all") chips.push(["sport", EV[state.sport].label]);
    if (state.cat !== "all") chips.push(["cat", state.cat]);
    if (state.gender !== "all") chips.push(["gender", state.gender === "F" ? "Femenino" : state.gender === "M" ? "Masculino" : "Mixta"]);
    if (state.city !== "all") chips.push(["city", cityLabel(state.city)]);
    if (state.status !== "all") chips.push(["status", state.status === "FIN" ? "Finalizó" : state.status]);
    $("#active-chips").innerHTML = chips.map(([k, v]) =>
      `<span class="chip">${esc(v)}<button type="button" data-chip="${k}" aria-label="Quitar filtro ${esc(v)}"><svg class="ic"><use href="#i-close"/></svg></button></span>`
    ).join("");
  }

  function render() {
    renderCategoryOptions();
    renderChips();
    const list = filtered();
    const visible = list.slice(0, state.page * PAGE);
    $("#result-count").textContent = list.length;
    const athletes = new Set(list.map(r => keyOf(r.name))).size;
    $("#filters-summary").innerHTML = `<b>${list.length}</b> ${list.length === 1 ? "resultado" : "resultados"} · ${athletes} ${athletes === 1 ? "deportista" : "deportistas"}`;
    $("#result-list").innerHTML = visible.map(rowHTML).join("");
    $("#empty").hidden = list.length > 0;
    $("#result-list").hidden = list.length === 0;
    const more = visible.length < list.length;
    $("#load-more").hidden = !more;
    $("#load-more").textContent = more ? `Ver más (${list.length - visible.length} restantes)` : "Ver más resultados";
    $("#list-count").innerHTML = list.length
      ? `Mostrando <b>${visible.length}</b> de <b>${list.length}</b> resultados`
      : "Sin resultados para mostrar";
    $("#list-foot").hidden = list.length === 0;
  }

  function resetFilters() {
    Object.assign(state, { q: "", day: "all", sport: "all", cat: "all", gender: "all", city: "all", status: "all", sort: "pos", page: 1 });
    $("#q").value = "";
    $("#q-clear").hidden = true;
    $("#f-sport").value = "all";
    $("#f-gender").value = "all";
    $("#f-city").value = "all";
    $("#f-status").value = "all";
    $("#f-sort").value = "pos";
    $$(".seg-btn").forEach(b => b.classList.toggle("is-on", b.dataset.day === "all"));
    render();
  }

  function bindFilters() {
    let t;
    $("#q").addEventListener("input", e => {
      const v = e.target.value;
      $("#q-clear").hidden = !v;
      clearTimeout(t);
      t = setTimeout(() => { state.q = v.trim(); state.page = 1; render(); }, 140);
    });
    $("#q-clear").addEventListener("click", () => {
      $("#q").value = ""; $("#q-clear").hidden = true; state.q = ""; state.page = 1; render(); $("#q").focus();
    });
    $$(".seg-btn").forEach(btn => btn.addEventListener("click", () => {
      $$(".seg-btn").forEach(b => b.classList.remove("is-on"));
      btn.classList.add("is-on");
      state.day = btn.dataset.day;
      state.page = 1;
      render();
    }));
    const bindSelect = (id, key) => $(id).addEventListener("change", e => {
      state[key] = e.target.value;
      state.page = 1;
      if (key === "sport" || key === "day") state.cat = "all";
      render();
    });
    bindSelect("#f-sport", "sport");
    bindSelect("#f-cat", "cat");
    bindSelect("#f-gender", "gender");
    bindSelect("#f-city", "city");
    bindSelect("#f-status", "status");
    bindSelect("#f-sort", "sort");

    $("#reset").addEventListener("click", resetFilters);
    $("#empty-reset").addEventListener("click", resetFilters);
    $("#load-more").addEventListener("click", () => {
      state.page++;
      const box = $("#result-list");
      const y = box.scrollHeight;
      render();
      box.scrollIntoView({ block: "end", behavior: "smooth" });
    });

    $("#active-chips").addEventListener("click", e => {
      const b = e.target.closest("[data-chip]");
      if (!b) return;
      const k = b.dataset.chip;
      if (k === "q") { state.q = ""; $("#q").value = ""; $("#q-clear").hidden = true; }
      else if (k === "day") { state.day = "all"; $$(".seg-btn").forEach(x => x.classList.toggle("is-on", x.dataset.day === "all")); }
      else if (k === "sport") { state.sport = "all"; $("#f-sport").value = "all"; state.cat = "all"; }
      else if (k === "cat") { state.cat = "all"; }
      else if (k === "gender") { state.gender = "all"; $("#f-gender").value = "all"; }
      else if (k === "city") { state.city = "all"; $("#f-city").value = "all"; }
      else if (k === "status") { state.status = "all"; $("#f-status").value = "all"; }
      state.page = 1;
      render();
    });

    $("#event-grid").addEventListener("click", e => {
      const b = e.target.closest("[data-jump-sport]");
      if (!b) return;
      resetFilters();
      state.sport = b.dataset.jumpSport;
      $("#f-sport").value = state.sport;
      render();
      document.getElementById("resultados").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => $("#q").focus({ preventScroll: true }), 500);
    });
  }

  /* ---------------- Athlete sheet ---------------- */
  let lastFocus = null;

  function openAthlete(key, updateHash = true) {
    const a = athleteByKey.get(key);
    if (!a) return;
    const rows = a.results.map(id => byId.get(id)).filter(Boolean).sort((x, y) => x.day - y.day || x.sport.localeCompare(y.sport));
    const days = [...new Set(rows.map(r => r.day))].sort();
    const badges = [...new Set(rows.map(r => r.sport))].map(s => `<span class="tag ${sportMeta[s].tag}">${esc(EV[s].short)}</span>`).join("");
    const resultsHTML = rows.map(r => {
      const stats = r.status === "FIN" ? `
        <div class="a-stat"><span>Pos. categoría</span><b>${r.pos}.º ${r.posCat ? `<small>/ ${r.posCat}</small>` : ""}</b></div>
        <div class="a-stat"><span>Pos. general</span><b>${r.posGlobal ? `${r.posGlobal}.º <small>/ ${r.posGlobalTotal}</small>` : "—"}</b></div>
        <div class="a-stat"><span>Tiempo total</span><b>${esc(dispTime(r.time))}</b></div>
        <div class="a-stat"><span>${r.sport === "run" ? "Ritmo" : r.sport === "cri" ? "Velocidad" : "Diferencia"}</span><b>${esc(r.sport === "run" ? (r.ritmo || "—") : r.sport === "cri" ? (r.vel || "—") : (r.diff || "—"))}</b></div>` : `
        <div class="a-stat"><span>Estado</span><b><span class="status status-${r.status.toLowerCase()}">${r.status}</span></b></div>
        <div class="a-stat"><span>Pos. categoría</span><b>—</b></div>
        <div class="a-stat"><span>Tiempo registrado</span><b>${esc(r.diplomaTime || "—")}</b></div>
        <div class="a-stat"><span>Pos. general</span><b>—</b></div>`;
      return `
        <div class="a-result">
          <div class="a-result-top">
            <span class="tag ${sportMeta[r.sport].tag}">${esc(EV[r.sport].short)}</span>
            <h3>${esc(r.category)}</h3>
            ${r.status !== "FIN" ? `<span class="status status-${r.status.toLowerCase()}">${r.status}</span>` : ""}
          </div>
          <div class="a-result-stats">${stats}</div>
          <div class="a-result-foot">
            <p>${esc(EV[r.sport].date)} · ${esc(EV[r.sport].distance)} · Útica, Cundinamarca</p>
            ${r.sport === "cri"
              ? `<span class="a-no-dip">El C.R.I. no emitió diploma</span>`
              : `<button type="button" class="a-dip-link" data-diploma="${esc(r.id)}"><svg class="ic"><use href="#i-medal"/></svg> Ver diploma</button>`}
          </div>
        </div>`;
    }).join("");

    const dorsals = [...new Set(rows.map(r => r.dorsal))];
    const extraDorsals = dorsals.slice(1);
    $("#athlete-body").innerHTML = `
      <header class="athlete-hero">
        <p class="kicker">Ficha del deportista</p>
        <h2 id="athlete-name">${esc(a.name)}</h2>
        <div class="a-meta">
          <span class="a-dorsal">#${rows[0].dorsal}</span>
          ${extraDorsals.length ? `<span>También con dorsal ${extraDorsals.map(d => `#${d}`).join(" · ")}</span>` : ""}
          <span class="dot-sep"></span><span>${esc(cityLabel(a.city))}</span>
          <span class="dot-sep"></span><span>${days.length} ${days.length === 1 ? "día" : "días"} de competencia</span>
        </div>
        <div class="a-badges">${badges}</div>
      </header>
      <div class="athlete-body">
        <p class="a-section-label">Participaciones</p>
        <div class="a-results">${resultsHTML}</div>
        <div class="athlete-actions">
          <button type="button" class="btn btn-solid" id="copy-athlete"><svg class="ic"><use href="#i-link"/></svg> Copiar enlace de esta ficha</button>
        </div>
        <p class="athlete-note">Los datos corresponden a las clasificaciones oficiales de TCT y a los diplomas de MTB y Trail Running. El C.R.I. no emitió diplomas. Si un deportista aparece en más de una prueba, aquí se reúnen todas sus participaciones.</p>
      </div>`;

    const modal = $("#athlete-modal");
    const wasHidden = modal.hidden;
    if (wasHidden) lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("locked");
    $(".sheet-close", modal).focus({ preventScroll: true });
    $(".athlete-sheet").scrollTop = 0;
    if (updateHash) history.replaceState(null, "", `#atleta=${encodeURIComponent(key)}`);

    $("#copy-athlete").onclick = () => copyLink(`#atleta=${encodeURIComponent(key)}`, "Enlace de la ficha copiado");
    $("#athlete-body").onclick = e => {
      const b = e.target.closest("[data-diploma]");
      if (b) openDiploma(b.dataset.diploma);
    };
  }

  function closeAthlete(updateHash = true) {
    const modal = $("#athlete-modal");
    if (modal.hidden) return;
    modal.hidden = true;
    if (updateHash) history.replaceState(null, "", location.pathname + location.search);
    if ($("#diploma-modal").hidden) document.body.classList.remove("locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* ---------------- Diploma ----------------
     Los diplomas se muestran RENDERIZANDO la pagina original del PDF oficial de TCT
     (DIPLOMAS MTB.pdf / DIPLOMAS RUNNING.pdf) con pdf.js. No hay replica ni
     redibujo: lo que se ve es la pagina exacta del PDF de TCT. */
  let currentDiploma = null;
  let currentDipPage = null;
  let dipRenderToken = 0;

  const DIP = { w: 1120, h: 866 };  // 792 x 612 pt (Carta horizontal) a escala de referencia

  /* Catalogo de paginas: id del resultado -> pagina dentro del PDF oficial. */
  let DIP_PAGES = null;
  let DIP_PAGES_PROMISE = null;

  function loadDipPages() {
    if (DIP_PAGES) return Promise.resolve(DIP_PAGES);
    if (!DIP_PAGES_PROMISE) {
      DIP_PAGES_PROMISE = fetch("assets/diploma-pages.json")
        .then(r => r.json())
        .then(j => { DIP_PAGES = j; return j; })
        .catch(err => { DIP_PAGES_PROMISE = null; throw err; });
    }
    return DIP_PAGES_PROMISE;
  }

  /* pdf.js: una instancia por PDF, reutilizada entre diplomas. */
  const pdfDocs = {};
  function getPdfDoc(sport) {
    if (pdfDocs[sport]) return pdfDocs[sport];
    if (!PDFJS) return Promise.reject(new Error("pdf.js no disponible"));
    const url = sport === "run" ? "assets/pdfs/diplomas-run.pdf" : "assets/pdfs/diplomas-mtb.pdf";
    pdfDocs[sport] = PDFJS.getDocument({ url }).promise;
    return pdfDocs[sport];
  }

  function diplomaHTML(r) {
    return `
      <div class="dip-frame">
        <div class="diploma" data-sport="${r.sport}">
          <canvas class="dip-canvas" id="dip-canvas"></canvas>
          <div class="dip-loading" id="dip-loading">Cargando diploma original…</div>
          <div class="dip-error" id="dip-error" hidden></div>
        </div>
      </div>`;
  }

  /* Resolucion de trabajo del canvas: el tamaño de la hoja Carta (1056x816 px)
     que es como se imprime. En pantalla se escala con CSS, nunca se re-renderiza. */
  const DIP_PRINT_W = 1056;
  const DIP_PRINT_H = 816;

  async function renderDiplomaPage(r, pageNum, token) {
    const canvas = $("#dip-canvas");
    if (!canvas) return;
    try {
      const doc = await getPdfDoc(r.sport);
      if (token !== dipRenderToken) return;
      const page = await doc.getPage(pageNum);
      if (token !== dipRenderToken) return;
      const base = page.getViewport({ scale: 1 });
      /* escala = de la pagina original (792x612 pt) al tamano de la hoja */
      const fit = Math.min(DIP_PRINT_W / base.width, DIP_PRINT_H / base.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      /* El viewport ya lleva la escala final: NO se aplica setTransform encima,
         porque eso duplicaria la escala y la pagina se saldria del lienzo. */
      const viewport = page.getViewport({ scale: fit * dpr });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = DIP_PRINT_W + "px";
      canvas.style.height = DIP_PRINT_H + "px";
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport: viewport }).promise;
      if (token !== dipRenderToken) return;
      const load = $("#dip-loading");
      if (load) load.hidden = true;
      const err = $("#dip-error");
      if (err) err.hidden = true;
    } catch (e) {
      if (token !== dipRenderToken) return;
      const load = $("#dip-loading");
      if (load) load.hidden = true;
      const err = $("#dip-error");
      if (err) { err.hidden = false; err.textContent = "No se pudo cargar el diploma original. Puedes descargarlo desde el PDF oficial."; }
      console.error("diploma render error", e);
    }
  }

  /* Modos de vista del diploma:
     "real"  = 1:1 (1056x816 px, el tamaño real de la hoja Carta) con scroll
     "fit"   = encajado en la ventana
     "zoom"  = 2x para leer detalle */
  const DIP_VIEW = { mode: "fit" };

  function fitDiploma() {
    const stage = $("#dip-stage");
    const d = $(".diploma", stage);
    if (!d) return;
    const cs = getComputedStyle(stage);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const availW = stage.clientWidth - padX;
    const availH = stage.clientHeight - padY;
    const canvas = $(".dip-canvas", stage);
    if (!canvas) return;
    const cw = DIP_PRINT_W;
    const ch = DIP_PRINT_H;
    const fitScale = Math.max(0.12, Math.min(availW / cw, availH / ch, 1));
    let scale;
    if (DIP_VIEW.mode === "real") scale = 1;
    else if (DIP_VIEW.mode === "zoom") scale = 2;
    else scale = fitScale;
    stage.style.setProperty("--dip-scale", scale.toFixed(4));
    d.style.width = Math.round(cw * scale) + "px";
    d.style.height = Math.round(ch * scale) + "px";
    stage.style.setProperty("--dip-w", Math.round(cw * scale) + "px");
    stage.style.setProperty("--dip-h", Math.round(ch * scale) + "px");
    if (DIP_VIEW.mode !== "zoom") { stage.scrollLeft = 0; stage.scrollTop = 0; }
  }

  function setDiplomaView(mode) {
    DIP_VIEW.mode = mode;
    const stage = $("#dip-stage");
    const btn = $("#dip-zoom");
    if (btn) btn.setAttribute("aria-pressed", String(mode === "zoom"));
    fitDiploma();
    if (mode === "zoom") {
      stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
      stage.scrollTop = 0;
    } else if (mode === "real") {
      stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
      stage.scrollTop = 0;
    }
  }

  function toggleDiplomaZoom() {
    setDiplomaView(DIP_VIEW.mode === "zoom" ? "fit" : "zoom");
  }

  async function openDiploma(id, updateHash = true) {
    const r = byId.get(id);
    if (!r || r.sport === "cri") return;
    currentDiploma = r;
    const token = ++dipRenderToken;
    $("#dip-stage").innerHTML = diplomaHTML(r);
    $("#dip-toolbar-name").textContent = `${r.name} · ${EV[r.sport].label}`;
    $(".dip-toolbar-info span").textContent = "Diploma original TCT";
    $("#diploma-modal").hidden = false;
    document.body.classList.add("locked");
    /* En pantallas con espacio se abre a 1:1 (tamano real de la hoja) para que
       todo el texto del diploma original se lea con nitidez. En movil, encajado. */
    DIP_VIEW.mode = window.innerWidth >= 1000 ? "real" : "fit";
    const zb = $("#dip-zoom");
    if (zb) zb.setAttribute("aria-pressed", "false");
    if (updateHash) history.replaceState(null, "", `#diploma=${encodeURIComponent(id)}`);
    try {
      const cat = await loadDipPages();
      if (token !== dipRenderToken) return;
      const pageNum = cat.pages && cat.pages[id];
      if (!pageNum) {
        const err = $("#dip-error");
        const load = $("#dip-loading");
        if (load) load.hidden = true;
        if (err) { err.hidden = false; err.textContent = "Este deporte no tiene diploma en el PDF oficial."; }
        return;
      }
      const dl = $("#dip-download");
      if (dl) {
        const src = cat[r.sport] && cat[r.sport].file;
        if (src) dl.href = src + "#page=" + pageNum;
      }
      /* Guardamos la pagina para que "Imprimir" abra el PDF original en esa pagina. */
      currentDipPage = { src: (cat[r.sport] && cat[r.sport].file) || "", num: pageNum };
      await renderDiplomaPage(r, pageNum, token);
      fitDiploma();
    } catch (e) {
      console.error("diploma open error", e);
    }
  }

  function closeDiploma(updateHash = true) {
    if ($("#diploma-modal").hidden) return;
    dipRenderToken++;
    $("#diploma-modal").hidden = true;
    currentDiploma = null;
    if (updateHash) history.replaceState(null, "", location.pathname + location.search);
    if ($("#athlete-modal").hidden) document.body.classList.remove("locked");
  }

  function copyLink(hash, message) {
    const url = location.href.split("#")[0] + hash;
    const done = () => showToast(message);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
    } else {
      fallbackCopy(url, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { showToast("No se pudo copiar el enlace"); }
    document.body.removeChild(ta);
  }

  let toastTimer;
  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* ---------------- Bindings ---------------- */
  function bindGlobal() {
    $("#result-list").addEventListener("click", e => {
      const dip = e.target.closest("[data-diploma]");
      if (dip) { e.stopPropagation(); openDiploma(dip.dataset.diploma); return; }
      const row = e.target.closest("[data-athlete]");
      if (row) openAthlete(row.dataset.athlete);
    });
    $("#result-list").addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const row = e.target.closest("[data-athlete]");
      if (row) { e.preventDefault(); openAthlete(row.dataset.athlete); }
    });

    $$("[data-close='athlete']").forEach(el => el.addEventListener("click", () => closeAthlete()));
    $$("[data-close='diploma']").forEach(el => el.addEventListener("click", () => closeDiploma()));
    $("#dip-print").addEventListener("click", () => {
      /* Imprimir: se abre el PDF ORIGINAL de TCT en la pagina exacta de este
         diploma. El visor del navegador imprime una sola pagina tal cual,
         en calidad vectorial, sin intermediarios. */
      if (currentDipPage && currentDipPage.src) {
        window.open(currentDipPage.src + "#page=" + currentDipPage.num, "_blank", "noopener");
        return;
      }
      window.print();
    });
    $("#dip-zoom").addEventListener("click", toggleDiplomaZoom);
    $("#dip-size").addEventListener("click", () => {
      /* Alterna entre tamano real (1:1) y encajado en la ventana. */
      setDiplomaView(DIP_VIEW.mode === "real" ? "fit" : "real");
      const lbl = $("#dip-size span");
      if (lbl) lbl.textContent = DIP_VIEW.mode === "real" ? "Ajustar" : "Tamaño real";
    });
    $("#dip-copy").addEventListener("click", () => {
      if (currentDiploma) copyLink(`#diploma=${encodeURIComponent(currentDiploma.id)}`, "Enlace del diploma copiado");
    });

    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      if (!$("#diploma-modal").hidden) closeDiploma();
      else if (!$("#athlete-modal").hidden) closeAthlete();
    });

    window.addEventListener("resize", () => { if (!$("#diploma-modal").hidden) fitDiploma(); });
    window.addEventListener("hashchange", routeFromHash);
  }

  function routeFromHash() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (h.startsWith("atleta=")) {
      openAthlete(h.slice(7), false);
    } else if (h.startsWith("diploma=")) {
      openDiploma(h.slice(8), false);
    }
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    initSummary();
    sportOptions();
    initCityOptions();
    updateGenderOptions();
    bindFilters();
    bindGlobal();
    render();
    if (location.hash) routeFromHash();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
