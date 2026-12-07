/* Fill Rate — escaneo de hojas (OCR) + tabla dinámica.
   Formato fijo de la hoja: desde Código en adelante:
   Código | Descripción | Departamento | PED EN PZ | SURT EN PZ | PED EN CJ | SURT EN CJ | Fill Rate
   Fill Rate = SURT EN PZ / PED EN PZ * 100 (se verifica también con cajas).
   Se guarda aparte de Existencias: 'existencias_frutas_fillrate_v1'. */
(() => {
  'use strict';

  const KEY = 'existencias_frutas_fillrate_v1';
  const TESS_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = parseFloat(String(v).replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  const fmtNum = (v) => (v === null || v === undefined ? '—' : (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100)));

  /* ---------- Cálculo ---------- */
  function computeFill(r) {
    const ped = num(r.pedPz), surt = num(r.surtPz);
    if (ped !== null && ped > 0 && surt !== null) return (surt / ped) * 100;
    const pedC = num(r.pedCj), surtC = num(r.surtCj);
    if (pedC !== null && pedC > 0 && surtC !== null) return (surtC / pedC) * 100;
    return null;
  }
  function fillClass(f) {
    if (f === null) return 'fr-na';
    if (f >= 99.5) return 'fr-ok';
    if (f >= 90) return 'fr-warn';
    return 'fr-bad';
  }
  function fmtFill(f) { return f === null ? '—' : (Math.round(f * 10) / 10) + '%'; }

  /* ---------- Parser del texto OCR ---------- */
  function cleanDesc(s) {
    return String(s || '').replace(/\s+/g, ' ')
      .replace(/^[^a-záéíóúñ0-9]+/i, '').replace(/[^a-záéíóúñ0-9]+$/i, '').trim();
  }
  /* Normaliza un token de la zona numérica: el OCR suele leer "1" como i/l/|,
     "0" como o, "2" como z, "5" como s. Si no se puede leer como número, null. */
  function normNumToken(t) {
    if (/^\d+([.,]\d+)?$/.test(t)) return t;
    let m = String(t).replace(/[il|!]/g, '1').replace(/[oO]/g, '0').replace(/[zZ]/g, '2').replace(/[sS]/g, '5');
    // "il" (1), "Zz" (2): el OCR parte un solo dígito en dos letras iguales.
    if (/^(\d)\1+$/.test(m)) m = m[0];
    if (/^\d+([.,]\d+)?$/.test(m)) return m;
    return null;
  }
  /* Extrae los números de la zona numérica (después del departamento).
     Devuelve {nums, bad} donde bad = tokens que no se pudieron leer como número. */
  function numsAfterDept(after) {
    const toks = String(after || '').split(/\s+/).filter(Boolean);
    const nums = [];
    let bad = 0;
    for (const t of toks) {
      const n = normNumToken(t);
      if (n !== null) nums.push(parseFloat(n.replace(',', '.')));
      else if (/[a-záéíóúñ]/i.test(t)) bad++;
    }
    return { nums, bad };
  }
  function parseFillRateText(text) {
    const rows = [], review = [];
    let skipped = 0;
    const lines = String(text || '').split(/\r?\n/);
    for (const rawLine of lines) {
      // Normaliza el departamento como lo suele leer el OCR: "FRUTFRU",
      // "FRUT FRU" o "RUT_FRU" (le falta la F) -> "FRUT_FRU".
      const line = rawLine.trim()
        .replace(/FRUT[\s_]?([A-Z]{3})/g, 'FRUT_$1')
        .replace(/(?<![A-Z])RUT_([A-Z]{3})/g, 'FRUT_$1');
      if (!line) continue;
      const codes = line.match(/\b0\d{6}\b/g);
      if (!codes) { skipped++; continue; }
      if (/fill\s*rate|ped\s*en\s*pz|departament/i.test(line) && codes.length === 0) { skipped++; continue; }
      const code = codes[0];
      const deptM = line.match(/FRUT_[A-Z]{3}/);
      let desc = '', dept = '', nums = [], badTokens = 0;
      if (deptM) {
        dept = deptM[0];
        const di = line.indexOf(dept);
        // descripción: entre el último código antes del departamento y el departamento
        let lastCodeEnd = 0;
        let idx = -1;
        while ((idx = line.indexOf(code, idx + 1)) !== -1 && idx < di) lastCodeEnd = idx + code.length;
        // si el código aparece dos veces, la descripción empieza tras la 2ª aparición
        desc = cleanDesc(line.slice(lastCodeEnd, di));
        const after = line.slice(di + dept.length);
        const parsed = numsAfterDept(after);
        nums = parsed.nums; badTokens = parsed.bad;
      } else {
        // sin departamento legible: números = tokens numéricos DESPUÉS del último
        // código (nunca el código mismo: "0153261" leído como número es 153261).
        const lastCodePos = line.lastIndexOf(code) + code.length;
        const tail = line.slice(lastCodePos);
        const parsed = numsAfterDept(tail);
        nums = parsed.nums; badTokens = parsed.bad;
        desc = cleanDesc(tail.replace(/\d+(?:[.,]\d+)?/g, ' ').replace(/FRUT.*/i, ''));
      }
      const row = {
        code,
        desc: desc || '(sin descripción)',
        dept: dept || '',
        pedPz: nums.length > 0 ? nums[0] : null,
        surtPz: nums.length > 1 ? nums[1] : null,
        pedCj: nums.length > 2 ? nums[2] : null,
        surtCj: nums.length > 3 ? nums[3] : null,
        printed: nums.length > 4 ? nums[4] : null,
        needsReview: false,
        flag: false,
      };
      const f = computeFill(row);
      if (row.printed !== null && f !== null && Math.abs(f - row.printed) > 1) row.flag = true;
      // Verificación cruzada con cajas: el fill por cajas debe coincidir con el
      // de piezas (en la hoja siempre es el mismo %). Si no coincide, alguna
      // cifra de cajas se leyó mal aunque las piezas estén bien.
      const pedC = num(row.pedCj), surtC = num(row.surtCj);
      if (pedC !== null && pedC > 0 && surtC !== null && f !== null) {
        if (Math.abs((surtC / pedC) * 100 - f) > 2) row.flag = true;
      }
      // Menos de 5 números (falta el fill impreso) o tokens ilegibles en la zona
      // numérica = algo se leyó mal: va a revisión, nunca se acepta en silencio.
      if (nums.length < 5 || badTokens > 0 || !row.desc || row.desc === '(sin descripción)' || !dept || row.flag) row.needsReview = true;
      rows.push(row);
      if (row.needsReview) review.push(row);
    }
    return { rows, review, skipped };
  }

  /* ---------- Datos de ejemplo (copiados de la foto real del 06-12-2026) ---------- */
  const SAMPLE = [
    { code: '0150040', desc: 'platano de exportacion kg. -->caja', dept: 'FRUT_FRU', pedPz: 15, surtPz: 15, pedCj: 15, surtCj: 15, printed: 100 },
    { code: '0150226', desc: 'aguacate en malla 1pz -->c12', dept: 'FRUT_VER', pedPz: 144, surtPz: 144, pedCj: 12, surtCj: 12, printed: 100 },
    { code: '0150001', desc: 'aguacate hass kg. -->caja', dept: 'FRUT_VER', pedPz: 35, surtPz: 35, pedCj: 35, surtCj: 35, printed: 100 },
    { code: '0150091', desc: 'chile poblano kg. -->caja', dept: 'FRUT_CHI', pedPz: 6, surtPz: 6, pedCj: 6, surtCj: 6, printed: 100 },
    { code: '0150083', desc: 'fresa canastilla pz -->c8', dept: 'FRUT_FRU', pedPz: 40, surtPz: 40, pedCj: 5, surtCj: 5, printed: 100 },
    { code: '0150069', desc: 'cilantro manojo pz -->c60', dept: 'FRUT_VER', pedPz: 600, surtPz: 600, pedCj: 10, surtCj: 10, printed: 100 },
    { code: '0150056', desc: 'acelgas manojo pz -->c24', dept: 'FRUT_VER', pedPz: 168, surtPz: 168, pedCj: 7, surtCj: 7, printed: 100 },
    { code: '0150388', desc: 'sandia sin semilla kg -->caja', dept: 'FRUT_VER', pedPz: 1, surtPz: 1, pedCj: 6, surtCj: 6, printed: 100 },
    { code: '0150000', desc: 'mango ataulfo kg. (ejemplo incompleto)', dept: 'FRUT_FRU', pedPz: 100, surtPz: 80, pedCj: 10, surtCj: 8, printed: 80 },
  ];

  /* ---------- Estado persistente ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object' && Array.isArray(s.rows)) return { rows: s.rows, pages: s.pages || 0, updatedAt: s.updatedAt || null };
    } catch (e) { /* sin datos */ }
    return { rows: [], pages: 0, updatedAt: null };
  }
  const state = load();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* lleno */ } };

  let pendingRows = [];   // filas de la(s) hoja(s) leída(s), aún no confirmadas con Listo
  let pendingPages = 0;
  let currentImage = null; // dataURL de la foto actual
  let rotation = 0;        // 0, 90, 180, 270
  let editingIndex = -1;   // índice en state.rows que se edita (-1 = ninguno)
  let editingPending = -1; // índice en pendingRows que se edita (revisión)

  /* ---------- Resumen ---------- */
  function summary(rows) {
    let ped = 0, surt = 0, below = 0;
    const worst = [];
    rows.forEach((r) => {
      ped += num(r.pedPz) || 0; surt += num(r.surtPz) || 0;
      const f = computeFill(r);
      if (f !== null && f < 99.5) { below++; worst.push({ r, f }); }
    });
    worst.sort((a, b) => a.f - b.f);
    const overall = ped > 0 ? (surt / ped) * 100 : null;
    return { count: rows.length, ped, surt, overall, below, worst: worst.slice(0, 5) };
  }

  /* ---------- Render: tabla dinámica ---------- */
  function visibleRows() {
    const q = ($('#fr-filter').value || '').trim().toLowerCase();
    let rows = state.rows.map((r, i) => ({ r, i }));
    if (q) rows = rows.filter(({ r }) => (r.desc || '').toLowerCase().includes(q) || (r.code || '').includes(q) || (r.dept || '').toLowerCase().includes(q));
    const sort = $('#fr-sort').value;
    if (sort === 'name') rows.sort((a, b) => (a.r.desc || '').localeCompare(b.r.desc || '', 'es'));
    else if (sort === 'best') rows.sort((a, b) => (computeFill(b.r) ?? -1) - (computeFill(a.r) ?? -1));
    else if (sort === 'pedDesc') rows.sort((a, b) => (num(b.r.pedPz) ?? -1) - (num(a.r.pedPz) ?? -1));
    else if (sort === 'pedAsc') rows.sort((a, b) => (num(a.r.pedPz) ?? Infinity) - (num(b.r.pedPz) ?? Infinity));
    else rows.sort((a, b) => (computeFill(a.r) ?? 101) - (computeFill(b.r) ?? 101));
    return rows;
  }
  function renderTable() {
    const s = summary(state.rows);
    const has = state.rows.length > 0;
    $('#fr-table-sec').hidden = !has && pendingRows.length === 0 ? true : $('#fr-table-sec').hidden;
    if (!has) { $('#fr-summary').innerHTML = ''; $('#fr-rows').innerHTML = ''; $('#fr-empty').hidden = false; return; }
    $('#fr-empty').hidden = true;
    $('#fr-summary').innerHTML = `
      <div class="fr-sum-grid">
        <div class="fr-sum"><span class="fr-sum-n">${s.count}</span><span class="fr-sum-l">productos</span></div>
        <div class="fr-sum"><span class="fr-sum-n">${s.ped}</span><span class="fr-sum-l">ped. PZ total</span></div>
        <div class="fr-sum"><span class="fr-sum-n">${s.surt}</span><span class="fr-sum-l">surt. PZ total</span></div>
        <div class="fr-sum"><span class="fr-sum-n ${fillClass(s.overall)}">${fmtFill(s.overall)}</span><span class="fr-sum-l">fill rate general</span></div>
        <div class="fr-sum"><span class="fr-sum-n ${s.below ? 'fr-bad' : 'fr-ok'}">${s.below}</span><span class="fr-sum-l">con menos de 100%</span></div>
      </div>
      ${s.worst.length ? `<div class="mm" style="margin-top:8px">Peores: ${s.worst.map((w) => `${esc(w.r.desc)} (${fmtFill(w.f)})`).join(' · ')}</div>` : '<div class="mm" style="margin-top:8px">Todo llegó al 100% 🎉</div>'}`;
    const list = visibleRows();
    const okN = state.rows.filter((x) => x.review && x.review.type === 'ok').length;
    const diffN = state.rows.filter((x) => x.review && x.review.type === 'diff').length;
    const revLine = `<div class="mm" style="margin-top:8px">Revisión: ${okN} OK ✓ · ${diffN} con diferencia</div>`;
    $('#fr-summary').innerHTML += revLine;
    $('#fr-rows').innerHTML = list.length ? list.map(({ r, i }) => {
      const f = computeFill(r);
      const rev = r.review || null;
      const revCls = rev ? (rev.type === 'ok' ? 'rev-ok' : 'rev-diff') : '';
      // Con signo: -5 = faltante, +5 = sobrante (ambos en rojo). Sin número + ✓ = OK verde.
      const revLabel = !rev ? 'Revisar' : (rev.type === 'ok' ? '✓' : (rev.value < 0 ? '-' + Math.abs(rev.value) : '+' + rev.value));
      const revSt = !rev ? 'st-none' : (rev.type === 'ok' ? 'st-ok' : 'st-diff');
      return `<div class="fr-row${r.needsReview ? ' review' : ''} ${revCls}" data-i="${i}">
        <div class="fr-row-main">
          <div class="fr-row-top"><span class="fr-code">${esc(r.code)}</span><span class="fr-desc">${esc(r.desc)}</span><span class="fr-badge ${fillClass(f)}">${fmtFill(f)}</span><button class="fr-del" data-del="${i}" aria-label="Borrar ${esc(r.desc)}">×</button></div>
          <div class="fr-row-sub"><span>${esc(r.dept || '—')}</span><span>Ped PZ <b>${fmtNum(r.pedPz)}</b> · Surt PZ <b>${fmtNum(r.surtPz)}</b></span><span>Ped CJ <b>${fmtNum(r.pedCj)}</b> · Surt CJ <b>${fmtNum(r.surtCj)}</b></span>${r.flag ? '<span class="fr-flag">⚠ no coincide con lo impreso</span>' : ''}${r.needsReview ? '<span class="fr-flag">revisar</span>' : ''}</div>
        </div>
        <button class="fr-review ${revSt}" data-rev="${i}" aria-label="Revisar ${esc(r.desc)}">${revLabel}</button>
      </div>`;
    }).join('') : '<div class="card mm">Nada coincide con ese filtro.</div>';
  }

  /* ---------- Render: revisión de hoja leída ---------- */
  function renderReview() {
    const wrap = $('#fr-review');
    if (!pendingRows.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const need = pendingRows.filter((r) => r.needsReview).length;
    $('#fr-review-summary').innerHTML = `Hoja ${pendingPages} leída: <b>${pendingRows.length} productos</b> en total en este reporte (${need} para revisar). ${pendingPages > 1 ? 'Ya llevas ' + pendingPages + ' hojas.' : ''}`;
    $('#fr-review-list').innerHTML = pendingRows.map((r, i) => {
      const f = computeFill(r);
      return `<div class="fr-row${r.needsReview ? ' review' : ''}" data-pi="${i}">
        <div class="fr-row-main">
          <div class="fr-row-top"><span class="fr-code">${esc(r.code)}</span><span class="fr-desc">${esc(r.desc)}</span><span class="fr-badge ${fillClass(f)}">${fmtFill(f)}</span><button class="fr-del" data-pdel="${i}" aria-label="Quitar ${esc(r.desc)}">×</button></div>
          <div class="fr-row-sub"><span>${esc(r.dept || '—')}</span><span>Ped PZ <b>${fmtNum(r.pedPz)}</b> · Surt PZ <b>${fmtNum(r.surtPz)}</b></span><span>Ped CJ <b>${fmtNum(r.pedCj)}</b> · Surt CJ <b>${fmtNum(r.surtCj)}</b></span>${r.flag ? '<span class="fr-flag">⚠ no coincide con lo impreso</span>' : ''}</div>
        </div>
      </div>`;
    }).join('');
  }

  /* ---------- Fusión (Listo): agrega pendientes, sin duplicar código ---------- */
  function mergePending() {
    const byCode = new Map(state.rows.map((r) => [r.code, r]));
    let added = 0, updated = 0;
    pendingRows.forEach((r) => {
      if (byCode.has(r.code)) {
        const idx = state.rows.findIndex((x) => x.code === r.code);
        const oldReview = state.rows[idx].review || null; // la marca de revisión no se pierde al re-escanear
        state.rows[idx] = r;
        if (!r.review && oldReview) state.rows[idx].review = oldReview;
        updated++;
      }
      else { state.rows.push(r); added++; }
    });
    state.pages += pendingPages;
    state.updatedAt = new Date().toISOString();
    pendingRows = []; pendingPages = 0;
    persist();
    return { added, updated };
  }

  /* ---------- Tabs ---------- */
  function switchTab(which) {
    const ex = which === 'existencias';
    $('#view-existencias').hidden = !ex;
    $('#view-fillrate').hidden = ex;
    $('#tab-existencias').classList.toggle('act', ex);
    $('#tab-fillrate').classList.toggle('act', !ex);
    $('#tab-existencias').setAttribute('aria-selected', String(ex));
    $('#tab-fillrate').setAttribute('aria-selected', String(!ex));
    $('#fab').style.display = ex ? '' : 'none';
    if (!ex) { renderTable(); if (state.rows.length) $('#fr-table-sec').hidden = false; }
  }

  /* ---------- OCR ---------- */
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = TESS_CDN;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('No se pudo cargar el lector (OCR). Revisa el internet e inténtalo de nuevo.'));
      document.head.appendChild(s);
    });
  }
  function preprocessImage(img) {
    // Aplica la rotación elegida y mejora el contraste para el OCR.
    const rad = (rotation * Math.PI) / 180;
    const swap = rotation === 90 || rotation === 270;
    const w = img.naturalWidth, h = img.naturalHeight;
    const maxW = 2200;
    const scale = Math.min(1, maxW / (swap ? h : w));
    const cw = Math.round((swap ? h : w) * scale), ch = Math.round((swap ? w : h) * scale);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const x = cv.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
    x.translate(cw / 2, ch / 2); x.rotate(rad); x.scale(scale, scale);
    x.drawImage(img, -w / 2, -h / 2);
    // escala de grises + contraste
    try {
      const d = x.getImageData(0, 0, cw, ch), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        const c = Math.max(0, Math.min(255, (g - 128) * 1.5 + 128));
        p[i] = p[i + 1] = p[i + 2] = c;
      }
      x.putImageData(d, 0, 0);
    } catch (e) { /* canvas sin pixeles legibles */ }
    return cv;
  }
  function ocrProgress(msg, pct) {
    const p = $('#fr-progress'), bar = $('.fr-bar');
    p.hidden = false; bar.hidden = false;
    p.textContent = msg;
    if (typeof pct === 'number') $('#fr-bar-fill').style.width = Math.round(pct * 100) + '%';
  }
  async function runOcr() {
    const msg = $('#fr-ocr-msg');
    msg.hidden = true; msg.textContent = '';
    if (!currentImage) { msg.hidden = false; msg.textContent = 'Primero toma o elige la foto de la hoja.'; return; }
    const btn = $('#fr-btn-ocr');
    btn.disabled = true;
    try {
      ocrProgress('Cargando el lector (OCR)…', 0.05);
      await loadTesseract();
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('No se pudo abrir la foto.')); img.src = currentImage; });
      const canvas = preprocessImage(img);
      ocrProgress('Leyendo hoja…', 0.15);
      const result = await window.Tesseract.recognize(canvas, 'spa+eng', {
        logger: (m) => { if (m.status === 'recognizing text' && typeof m.progress === 'number') ocrProgress('Leyendo hoja… ' + Math.round(m.progress * 100) + '%', 0.15 + m.progress * 0.8); },
        tessedit_pageseg_mode: '6',
      });
      const text = (result && result.data && result.data.text) || '';
      const parsed = parseFillRateText(text);
      ocrProgress('Hoja leída: ' + parsed.rows.length + ' productos.', 1);
      if (!parsed.rows.length) {
        msg.hidden = false;
        msg.textContent = 'No se leyó ningún producto. Prueba girando la foto, con más luz y la hoja completa. Texto leído: ' + text.slice(0, 200);
        return;
      }
      pendingRows = pendingRows.concat(parsed.rows);
      pendingPages += 1;
      renderReview();
      $('#fr-preview-wrap').hidden = true;
      currentImage = null; rotation = 0;
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = `Hoja leída: ${parsed.rows.length} productos (${parsed.review.length} para revisar).`; setTimeout(() => t.classList.remove('show'), 4500); }
    } catch (e) {
      msg.hidden = false;
      msg.textContent = 'No se pudo leer la hoja: ' + (e && e.message ? e.message : e) + ' El escaneo necesita internet la primera vez.';
    } finally {
      btn.disabled = false;
      setTimeout(() => { $('#fr-progress').hidden = true; $('.fr-bar').hidden = true; }, 1200);
    }
  }

  /* ---------- Exportar ---------- */
  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function shareOrDownload(fn, blob, type) {
    try {
      const file = new File([blob], fn, { type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Fill Rate frutas' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    download(fn, blob);
  }
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function exportTxt() {
    const s = summary(state.rows);
    const okN = state.rows.filter((x) => x.review && x.review.type === 'ok').length;
    const diffN = state.rows.filter((x) => x.review && x.review.type === 'diff').length;
    const lines = ['FILL RATE DE FRUTAS — ' + ymd(new Date()), `Productos: ${s.count} · Ped PZ: ${s.ped} · Surt PZ: ${s.surt} · Fill Rate general: ${fmtFill(s.overall)} · Menos de 100%: ${s.below} · Revisión: ${okN} OK, ${diffN} con diferencia`, '', 'CODIGO | DESCRIPCION | DEPTO | PED PZ | SURT PZ | PED CJ | SURT CJ | FILL % | REV'];
    state.rows.forEach((r) => lines.push(`${r.code} | ${r.desc} | ${r.dept} | ${fmtNum(r.pedPz)} | ${fmtNum(r.surtPz)} | ${fmtNum(r.pedCj)} | ${fmtNum(r.surtCj)} | ${fmtFill(computeFill(r))} | ${reviewText(r)}`));
    shareOrDownload(`fill-rate-${ymd(new Date())}.txt`, new Blob([lines.join('\n')], { type: 'text/plain' }), 'text/plain');
  }
  function exportImg() {
    const s = summary(state.rows);
    const rows = state.rows;
    const W = 760, ROW = 30, H = 150 + (rows.length || 1) * ROW + 24, S = 2;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const x = cv.getContext('2d');
    x.scale(S, S);
    const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#000'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, W - 1, H - 1);
    x.textBaseline = 'middle'; x.textAlign = 'center';
    x.fillStyle = '#000'; x.font = `700 16px ${FONT}`; x.fillText('FILL RATE DE FRUTAS — ' + ymd(new Date()), W / 2, 24);
    x.font = `400 12px ${FONT}`; x.fillText(`Productos: ${s.count} · Ped PZ: ${s.ped} · Surt PZ: ${s.surt} · Fill Rate: ${fmtFill(s.overall)}`, W / 2, 48);
    x.fillStyle = '#808080'; x.fillRect(0, 62, W, 30);
    x.fillStyle = '#fff'; x.font = `700 12px ${FONT}`; x.fillText('FILL RATE', W / 2, 78);
    const top = 92;
    x.fillStyle = '#2e2e2e'; x.fillRect(0, top, W, 28);
    x.fillStyle = '#fff'; x.font = `700 10px ${FONT}`; x.textAlign = 'left';
    x.fillText('DESCRIPCION', 12, top + 15);
    x.textAlign = 'right'; x.fillText('PED', 500, top + 15); x.fillText('SURT', 570, top + 15); x.fillText('FILL %', 650, top + 15); x.fillText('REV', W - 12, top + 15);
    x.strokeStyle = '#000'; x.lineWidth = 0.6;
    rows.forEach((r, i) => {
      const y = top + 28 + i * ROW;
      x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke();
      if (i === rows.length - 1) { x.beginPath(); x.moveTo(0, y + ROW); x.lineTo(W, y + ROW); x.stroke(); }
      x.fillStyle = '#000'; x.font = `400 11px ${FONT}`; x.textAlign = 'left';
      let n = r.code + '  ' + r.desc; if (n.length > 62) n = n.slice(0, 60) + '…';
      x.fillText(n, 12, y + 16);
      x.textAlign = 'right'; x.font = `600 11px ${FONT}`;
      x.fillText(fmtNum(r.pedPz), 500, y + 16); x.fillText(fmtNum(r.surtPz), 570, y + 16); x.fillText(fmtFill(computeFill(r)), 650, y + 16);
      const rv = reviewText(r);
      x.fillStyle = rv === 'OK' ? '#15803d' : (rv === '—' ? '#999' : '#b91c1c');
      x.fillText(rv, W - 12, y + 16);
    });
    cv.toBlob((blob) => { if (blob) shareOrDownload(`fill-rate-${ymd(new Date())}.png`, blob, 'image/png'); }, 'image/png');
  }

  /* ---------- Edición ---------- */
  function openEdit(index, isPending) {
    const r = isPending ? pendingRows[index] : state.rows[index];
    if (!r) return;
    editingIndex = isPending ? -1 : index;
    editingPending = isPending ? index : -1;
    $('#fr-edit-code').value = r.code || '';
    $('#fr-edit-desc').value = r.desc || '';
    $('#fr-edit-dept').value = r.dept || '';
    $('#fr-edit-pedpz').value = r.pedPz ?? '';
    $('#fr-edit-surtpz').value = r.surtPz ?? '';
    $('#fr-edit-pedcj').value = r.pedCj ?? '';
    $('#fr-edit-surtcj').value = r.surtCj ?? '';
    const f = computeFill(r);
    $('#fr-edit-fill').textContent = 'Fill rate: ' + fmtFill(f);
    $('#m-fr-edit').classList.add('open');
    setTimeout(() => $('#fr-edit-desc').focus(), 50);
  }
  function saveEdit() {
    const r = editingPending >= 0 ? pendingRows[editingPending] : state.rows[editingIndex];
    if (!r) return;
    r.code = $('#fr-edit-code').value.trim() || r.code;
    r.desc = $('#fr-edit-desc').value.trim() || r.desc;
    r.dept = $('#fr-edit-dept').value.trim().toUpperCase();
    r.pedPz = num($('#fr-edit-pedpz').value);
    r.surtPz = num($('#fr-edit-surtpz').value);
    r.pedCj = num($('#fr-edit-pedcj').value);
    r.surtCj = num($('#fr-edit-surtcj').value);
    const f = computeFill(r);
    r.flag = r.printed !== null && f !== null && Math.abs(f - r.printed) > 1;
    r.needsReview = r.flag || r.pedPz === null || r.surtPz === null;
    $('#m-fr-edit').classList.remove('open');
    if (editingPending >= 0) renderReview(); else { persist(); renderTable(); }
    editingIndex = -1; editingPending = -1;
  }

  /* ---------- Revisión con teclado numérico propio ---------- */
  let kpIndex = -1, kpTyped = '', kpNeg = false;
  function reviewText(r) {
    const rev = r.review || null;
    if (!rev) return '—';
    if (rev.type === 'ok') return 'OK';
    return rev.value < 0 ? '-' + Math.abs(rev.value) : '+' + rev.value;
  }
  function signedTyped() {
    if (kpTyped === '') return '—';
    return (kpNeg ? '-' : '+') + kpTyped;
  }
  function renderKeypad() {
    const r = state.rows[kpIndex];
    if (!r) return;
    $('#fr-kp-name').textContent = r.desc || r.code || '';
    const disp = $('#fr-kp-display');
    disp.textContent = signedTyped();
    disp.classList.toggle('diff', kpTyped !== '');
    const signBtn = $('#fr-kp-sign');
    if (signBtn) {
      signBtn.textContent = kpNeg ? '−' : '+';
      signBtn.classList.toggle('neg-on', kpNeg);
      signBtn.classList.toggle('pos-on', !kpNeg);
    }
    $('#fr-kp-hint').textContent = kpTyped === ''
      ? 'Sin número + ✓ = VERDE (está bien / verificado OK).'
      : (kpNeg
        ? 'Se guardará en ROJO como -' + kpTyped + ' (FALTANTE).'
        : 'Se guardará en ROJO como +' + kpTyped + ' (SOBRANTE).');
  }
  function openKeypad(index) {
    const r = state.rows[index];
    if (!r) return;
    kpIndex = index;
    if (r.review && r.review.type === 'diff') {
      kpTyped = String(Math.abs(r.review.value));
      kpNeg = r.review.value < 0;
    } else {
      kpTyped = ''; kpNeg = false;
    }
    renderKeypad();
    $('#m-fr-keypad').classList.add('open');
  }
  function closeKeypad() { $('#m-fr-keypad').classList.remove('open'); kpIndex = -1; kpTyped = ''; kpNeg = false; }
  function confirmKeypad() {
    const r = state.rows[kpIndex];
    if (!r) { closeKeypad(); return; }
    // Sin número = OK verde. Con número: -N = faltante, +N = sobrante (rojo).
    r.review = kpTyped === '' ? { type: 'ok' } : { type: 'diff', value: (kpNeg ? -1 : 1) * parseInt(kpTyped, 10) };
    persist(); closeKeypad(); renderTable();
  }

  /* ---------- Eventos ---------- */
  function bind() {
    $('#tab-existencias').addEventListener('click', () => switchTab('existencias'));
    $('#tab-fillrate').addEventListener('click', () => switchTab('fillrate'));

    $('#fr-btn-scan').addEventListener('click', () => $('#fr-file').click());
    $('#fr-file').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        currentImage = rd.result; rotation = 0;
        const img = $('#fr-preview');
        img.src = currentImage; img.style.transform = 'rotate(0deg)';
        $('#fr-preview-wrap').hidden = false;
        $('#fr-ocr-msg').hidden = true;
      };
      rd.readAsDataURL(file);
      e.target.value = '';
    });
    $('#fr-rotate').addEventListener('click', () => {
      rotation = (rotation + 90) % 360;
      $('#fr-preview').style.transform = `rotate(${rotation}deg)`;
    });
    $('#fr-btn-ocr').addEventListener('click', runOcr);

    $('#fr-btn-more').addEventListener('click', () => { $('#fr-preview-wrap').hidden = true; currentImage = null; $('#fr-file').click(); });
    $('#fr-btn-done').addEventListener('click', () => {
      const res = mergePending();
      $('#fr-review').hidden = true;
      $('#fr-table-sec').hidden = false;
      renderTable();
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = `Reporte listo: ${state.rows.length} productos (${res.added} nuevos, ${res.updated} actualizados).`; setTimeout(() => t.classList.remove('show'), 4500); }
      document.getElementById('fr-table-sec').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#fr-btn-discard').addEventListener('click', () => { pendingRows = []; pendingPages = 0; renderReview(); });

    $('#fr-btn-sample').addEventListener('click', () => {
      state.rows = SAMPLE.map((r) => ({ ...r, needsReview: false, flag: false }));
      state.pages = 1; state.updatedAt = new Date().toISOString();
      persist();
      $('#fr-table-sec').hidden = false;
      renderTable();
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = 'Datos de ejemplo cargados (9 productos, uno al 80%).'; setTimeout(() => t.classList.remove('show'), 4500); }
    });

    $('#fr-filter').addEventListener('input', renderTable);
    $('#fr-sort').addEventListener('change', renderTable);
    $('#fr-rows').addEventListener('click', (e) => {
      const rev = e.target.closest('[data-rev]');
      if (rev) { openKeypad(Number(rev.dataset.rev)); return; }
      const del = e.target.closest('[data-del]');
      if (del) { state.rows.splice(Number(del.dataset.del), 1); persist(); renderTable(); return; }
      const row = e.target.closest('.fr-row');
      if (row) openEdit(Number(row.dataset.i), false);
    });
    // Teclado numérico propio (no usa el teclado del teléfono)
    document.querySelectorAll('#m-fr-keypad [data-k]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k;
      if (k === 'del') kpTyped = kpTyped.slice(0, -1);
      else if (k === 'sign') kpNeg = !kpNeg;
      else if (kpTyped.length < 5) kpTyped += k;
      renderKeypad();
    }));
    $('#fr-kp-ok').addEventListener('click', confirmKeypad);
    $('#fr-kp-clear').addEventListener('click', () => {
      const r = state.rows[kpIndex];
      if (r) { r.review = null; persist(); }
      closeKeypad(); renderTable();
    });
    document.querySelectorAll('#m-fr-keypad [data-close]').forEach((b) => b.addEventListener('click', () => { kpIndex = -1; kpTyped = ''; kpNeg = false; }));
    $('#fr-review-list').addEventListener('click', (e) => {
      const del = e.target.closest('[data-pdel]');
      if (del) { pendingRows.splice(Number(del.dataset.pdel), 1); renderReview(); return; }
      const row = e.target.closest('.fr-row');
      if (row) openEdit(Number(row.dataset.pi), true);
    });
    $('#fr-edit-ok').addEventListener('click', saveEdit);
    ['fr-edit-pedpz', 'fr-edit-surtpz', 'fr-edit-pedcj', 'fr-edit-surtcj'].forEach((id) => {
      $('#' + id).addEventListener('input', () => {
        const tmp = { pedPz: num($('#fr-edit-pedpz').value), surtPz: num($('#fr-edit-surtpz').value), pedCj: num($('#fr-edit-pedcj').value), surtCj: num($('#fr-edit-surtcj').value) };
        $('#fr-edit-fill').textContent = 'Fill rate: ' + fmtFill(computeFill(tmp));
      });
    });

    $('#fr-btn-txt').addEventListener('click', exportTxt);
    $('#fr-btn-img').addEventListener('click', exportImg);
    $('#fr-btn-clear').addEventListener('click', () => $('#m-fr-clear').classList.add('open'));
    $('#fr-clear-ok').addEventListener('click', () => {
      state.rows = []; state.pages = 0; state.updatedAt = null;
      persist(); renderTable();
      $('#m-fr-clear').classList.remove('open');
      $('#fr-table-sec').hidden = true;
    });
    document.querySelectorAll('#m-fr-edit [data-close], #m-fr-clear [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('.overlay').classList.remove('open')));
  }

  bind();
  if (state.rows.length) { /* el reporte guardado se muestra al entrar a Fill Rate */ }
  renderTable();

  window.__fillrate = { parseFillRateText, computeFill, summary, state, SAMPLE, mergePending, switchTab, renderTable, reviewText, openKeypad, get pendingRows() { return pendingRows; }, setPending(rows) { pendingRows = rows; pendingPages = 1; renderReview(); } };
})();
