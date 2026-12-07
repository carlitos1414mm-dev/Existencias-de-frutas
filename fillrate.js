/* Fill Rate v3.6 — escaneo de hojas (OCR posicional) + tabla tipo Excel.
   Formato fijo de la hoja: desde Código en adelante:
   Código | Descripción | Departamento | PED EN PZ | SURT EN PZ | PED EN CJ | SURT EN CJ | Fill Rate
   Fill Rate = SURT EN PZ / PED EN PZ * 100 (se verifica también con cajas).
   Se guarda aparte de Existencias: 'existencias_frutas_fillrate_v1'.
   ---------------------------------------------------------------------------
   v3.6 (2026-12-07): el escaneo de v3 falló en el teléfono (filas con
   códigos y números mezclados de renglones vecinos, fills absurdos de 0%
   o 250%). Causa: el parser usaba el texto plano de Tesseract, cuyas
   líneas se rompen en esta tabla densa de letra chica — y más cuando la
   foto viene de lado. El parser nuevo es POSICIONAL (palabras con su caja
   y coordenadas, nunca líneas de texto plano):
     1. Pase completo (spa+eng): códigos como anclas de renglón (con
        reparación de códigos mal leídos) + descripciones + departamento.
     2. Pase numérico: recorte de la zona de números (0.55–0.86 del ancho),
        solo dígitos, para detectar las bandas (renglones) y las 5 columnas.
     3. Tiras por renglón: cada renglón se recorta solo, se endereza según
        la inclinación de la hoja y se lee con PSM 7 (una sola línea) y
        solo dígitos — así un renglón ya no puede robar números del vecino.
   Validación (reglas de la hoja real):
     - El fill rate casi siempre es 100: si Ped ≠ Surt, lo más probable es
       error de OCR, no faltante. La fila se marca para revisar y, si un
       lado es claramente válido y el otro no cuadra, el dudoso queda en
       BLANCO para corregir a mano (nunca se inventa un fill de 0% o 250%).
     - Piezas = cajas × unidades por caja (la descripción trae -->cNN):
       si falta un número pero el otro lado y las unidades están claros,
       se calcula — solo cuando es exacto y coincide con fill 100.
     - La hoja repite el código dentro de la descripción ("0150040 0150040
       platano..."): ese segundo código se ELIMINA, nunca es cantidad ni
       parte del nombre.
   La tabla es UNA sola, tipo Excel (como la hoja impresa): las filas
   dudosas van en amarillo DENTRO de la misma tabla, se corrigen tocando
   la celda. Ya no hay lista de revisión separada. */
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
  const median = (a) => {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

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

  /* ---------- Validación de una fila (reglas de la hoja real) ---------- */
  function unitsOf(desc) {
    const m = /-->c(\d+)/.exec(String(desc || ''));
    return m ? parseInt(m[1], 10) : null;
  }
  function validateRow(r) {
    let pedPz = num(r.pedPz), surtPz = num(r.surtPz), pedCj = num(r.pedCj), surtCj = num(r.surtCj);
    let printed = num(r.printed);
    const notes = [];
    // Límites imposibles para esta hoja: nunca se muestra un valor absurdo.
    if (pedPz !== null && (pedPz < 0 || pedPz > 1000)) { pedPz = null; notes.push('pedPz imposible'); }
    if (surtPz !== null && (surtPz < 0 || surtPz > 1000)) { surtPz = null; notes.push('surtPz imposible'); }
    if (pedCj !== null && (pedCj < 0 || pedCj > 100)) { pedCj = null; notes.push('pedCj imposible'); }
    if (surtCj !== null && (surtCj < 0 || surtCj > 100)) { surtCj = null; notes.push('surtCj imposible'); }
    if (printed !== null && (printed < 0 || printed > 100)) printed = null;
    if (printed === 0 && surtPz !== null && surtPz > 0) printed = null; // '0' casi siempre es '100' mal leído
    const units = unitsOf(r.desc);
    const dpz = (cj) => (units && cj !== null ? cj * units : null);
    const dcj = (pz) => (units && pz !== null && pz % units === 0 ? pz / units : null);
    const fitsPz = (pz, cj) => units && pz !== null && cj !== null && Math.abs(pz - cj * units) < 1e-9;
    // Derivar un número que falta, solo si es exacto y coincide con fill 100.
    if (pedPz === null && pedCj !== null && units) {
      const c = dpz(pedCj);
      if (c !== null && surtPz !== null && Math.abs(c - surtPz) < 1e-9) { pedPz = c; notes.push('pedPz derivado'); }
    }
    if (surtPz === null && surtCj !== null && units) {
      const c = dpz(surtCj);
      if (c !== null && pedPz !== null && Math.abs(c - pedPz) < 1e-9) { surtPz = c; notes.push('surtPz derivado'); }
    }
    if (pedCj === null && pedPz !== null && units) {
      const c = dcj(pedPz);
      if (c !== null && surtCj !== null && Math.abs(c - surtCj) < 1e-9) { pedCj = c; notes.push('pedCj derivado'); }
    }
    if (surtCj === null && surtPz !== null && units) {
      const c = dcj(surtPz);
      if (c !== null && pedCj !== null && Math.abs(c - pedCj) < 1e-9) { surtCj = c; notes.push('surtCj derivado'); }
    }
    // Ped ≠ Surt: si un lado cuadra con las unidades y el otro no, el que no
    // cuadra queda en blanco (es error de OCR, no faltante real).
    if (pedPz !== null && surtPz !== null && pedPz !== surtPz) {
      if (fitsPz(pedPz, pedCj) && !fitsPz(surtPz, surtCj)) { surtPz = null; notes.push('surtPz no cuadra -> blanco'); }
      else if (fitsPz(surtPz, surtCj) && !fitsPz(pedPz, pedCj)) { pedPz = null; notes.push('pedPz no cuadra -> blanco'); }
    }
    if (pedCj !== null && surtCj !== null && pedCj !== surtCj) {
      if (fitsPz(pedPz, pedCj) && !fitsPz(surtPz, surtCj)) { surtCj = null; notes.push('surtCj no cuadra -> blanco'); }
      else if (fitsPz(surtPz, surtCj) && !fitsPz(pedPz, pedCj)) { pedCj = null; notes.push('pedCj no cuadra -> blanco'); }
    }
    // Fill absurdo (<50% o >150%): no se inventa; se blanquea el lado que no cuadra.
    if (pedPz && surtPz && pedPz > 0) {
      const f = (surtPz / pedPz) * 100;
      if (f < 50 || f > 150) {
        if (fitsPz(pedPz, pedCj) && !fitsPz(surtPz, surtCj)) { surtPz = null; notes.push('fill absurdo: surtPz blanco'); }
        else if (fitsPz(surtPz, surtCj) && !fitsPz(pedPz, pedCj)) { pedPz = null; notes.push('fill absurdo: pedPz blanco'); }
        else notes.push('fill absurdo sin resolver');
      }
    }
    // ¿Necesita revisión? (fila amarilla en la tabla)
    let needsReview = false;
    if (r.codeUncertain) { needsReview = true; notes.push('código dudoso'); }
    if (!r.desc || r.desc.length < 3) { needsReview = true; notes.push('sin descripción'); }
    if (pedPz === null || surtPz === null) { needsReview = true; notes.push('falta PZ'); }
    if (pedCj === null || surtCj === null) { needsReview = true; notes.push('falta CJ'); }
    if (pedPz !== null && surtPz !== null && pedPz !== surtPz) { needsReview = true; notes.push('ped!=surt PZ'); }
    if (pedCj !== null && surtCj !== null && pedCj !== surtCj) { needsReview = true; notes.push('ped!=surt CJ'); }
    // El fill impreso solo se reclama cuando la fila NO es coherente por sí
    // misma: si piezas y cajas coinciden (fill 100), un impreso de '10' es
    // error de lectura del impreso, no de los números.
    let flag = false;
    if (printed !== null) {
      let f = null;
      if (pedPz && surtPz) f = (surtPz / pedPz) * 100;
      else if (pedCj && surtCj) f = (surtCj / pedCj) * 100;
      const selfConsistent = pedPz !== null && surtPz !== null && pedPz === surtPz
        && pedCj !== null && surtCj !== null && pedCj === surtCj;
      if (f !== null && Math.abs(f - printed) > 1 && !selfConsistent) {
        flag = true; needsReview = true; notes.push('no coincide impreso');
      }
    }
    return {
      code: r.code, desc: r.desc, dept: r.dept || '',
      pedPz, surtPz, pedCj, surtCj, printed,
      needsReview, flag, notes,
      codeUncertain: !!r.codeUncertain, review: r.review || null,
    };
  }

  /* ---------- Parser posicional (palabras con coordenadas) ---------- */
  function wordsOf(data) {
    const out = [];
    const ws = (data && data.words) || [];
    for (const w of ws) {
      const t = String(w.text || '').trim();
      if (!t || !w.bbox) continue;
      const x0 = w.bbox.x0, y0 = w.bbox.y0, x1 = w.bbox.x1, y1 = w.bbox.y1;
      out.push({ text: t, x: x0, y: y0, w: x1 - x0, h: y1 - y0, xc: (x0 + x1) / 2, yc: (y0 + y1) / 2, conf: w.confidence || 0 });
    }
    return out;
  }
  function normDept(tok) {
    const t = String(tok).toUpperCase().replace(/\|/g, 'I').replace(/[^A-Z0-9_]/g, '');
    let m = /FRUT_?([A-Z]{3})/.exec(t);
    if (m) return 'FRUT_' + m[1];
    m = /RUT_([A-Z]{3})/.exec(t);
    if (m) return 'FRUT_' + m[1];
    return null;
  }
  // Número estricto: solo dígitos tras mapear los parecidos (l/I/|->1, o/O->0,
  // S->5, Z->2). Si queda alguna letra, NO es número (así "FRUT_|" o "1pz"
  // nunca se cuelan como cantidad).
  function normNumToken(tok) {
    let t = String(tok).trim().replace(/,/g, '.');
    t = t.replace(/l/g, '1').replace(/I/g, '1').replace(/\|/g, '1').replace(/!/g, '1')
      .replace(/O/g, '0').replace(/o/g, '0').replace(/S/g, '5').replace(/Z/g, '2');
    if (/[A-Za-z]/.test(t)) return null;
    t = t.replace(/[^0-9.]/g, '');
    if (/^\d+(\.\d+)?$/.test(t || '')) return parseFloat(t);
    return null;
  }
  // Código de 7 dígitos con reparación: '151391' -> '0151391' (la F se lee
  // como 1), '2428' -> '0152428' (solo la cola), '0120752' se guarda tal cual
  // pero marcado como dudoso (un dígito mal leído, se corrige tocando).
  function repairCode(tok) {
    let t = String(tok).trim().replace(/O/g, '0').replace(/o/g, '0').replace(/l/g, '1').replace(/I/g, '1');
    t = t.replace(/[^0-9]/g, '');
    if (/^0\d{6}$/.test(t)) return { code: t, certain: true };
    if (/^1\d{5}$/.test(t)) return { code: '0' + t, certain: true };
    if (/^\d{4}$/.test(t)) return { code: '015' + t, certain: true };
    if (/^01\d{5}$/.test(t)) return { code: t, certain: false };
    if (/^0\d{5}$/.test(t)) return { code: t, certain: false };
    return null;
  }
  function cleanDesc(s) {
    return String(s || '').replace(/\s+/g, ' ')
      .replace(/^[^a-záéíóúñ0-9]+/i, '').replace(/[^a-záéíóúñ0-9]+$/i, '').trim();
  }
  function findAnchors(words, W) {
    const medH = median(words.map((w) => w.h)) || 14;
    const tol = medH;
    const band = words.filter((w) => w.xc >= 0.20 * W && w.xc <= 0.38 * W);
    const cand = [];
    for (const w of band) {
      const rc = repairCode(w.text);
      if (rc) cand.push({ ...w, code: rc.code, certain: rc.certain });
    }
    cand.sort((a, b) => a.yc - b.yc);
    const anchors = [];
    for (const w of cand) {
      const last = anchors[anchors.length - 1];
      if (last && Math.abs(w.yc - last.y) <= tol) {
        if (w.certain && !last.certain) { last.code = w.code; last.certain = true; }
        last.ys.push(w.yc);
        if (w.x < last.codeX) { last.codeX = w.x; last.codeY = w.yc; }
      } else {
        anchors.push({ code: w.code, certain: w.certain, ys: [w.yc], y: w.yc, codeX: w.x, codeY: w.yc });
      }
    }
    for (const a of anchors) a.y = median(a.ys);
    const seen = new Set();
    return anchors.filter((a) => !seen.has(a.code) && (seen.add(a.code), true));
  }
  function fitSlope(anchors, words, W) {
    const medH = median(words.map((w) => w.h)) || 14;
    const band = words.filter((w) => w.xc >= 0.20 * W && w.xc <= 0.38 * W);
    const slopes = [];
    for (const a of anchors) {
      const pair = band.filter((w) => Math.abs(w.yc - a.y) <= medH && w.x > a.codeX + 50);
      if (pair.length) {
        const d = pair[0];
        const dx = d.xc - a.codeX, dy = d.yc - a.codeY;
        if (dx > 50) slopes.push(dy / dx);
      }
    }
    return slopes.length >= 5 ? median(slopes) : -0.01;
  }
  function assignDescriptions(anchors, words, W, slope, pitch) {
    const descWords = words.filter((w) => w.xc > 0.30 * W && w.xc < 0.56 * W);
    for (const a of anchors) {
      const pred = (x) => a.y + slope * (x - a.codeX);
      const toks = [];
      let dept = null;
      for (const w of descWords) {
        const p = pred(w.xc);
        if (Math.abs(w.yc - p) > 0.45 * pitch) continue;
        let ok = true;
        for (const b of anchors) {
          if (b === a) continue;
          const pb = b.y + slope * (w.xc - b.codeX);
          if (Math.abs(w.yc - pb) < Math.abs(w.yc - p)) { ok = false; break; }
        }
        if (!ok) continue;
        const d = normDept(w.text);
        if (d && dept === null) { dept = d; continue; }
        if (repairCode(w.text)) continue; // el código duplicado de la descripción se elimina
        toks.push([w.x, w.text]);
      }
      toks.sort((x, y) => x[0] - y[0]);
      a.desc = cleanDesc(toks.map((t) => t[1]).join(' ')) || '(sin descripción)';
      a.dept = dept || '';
    }
  }
  // Líneas de columna: x = a + b*y por columna (la hoja está en perspectiva,
  // las columnas se juntan hacia abajo). Se parte de las fracciones del
  // formato impreso y se ajusta con la mediana de las palabras numéricas.
  function fitColumnLines(numWords, W) {
    const init = [0.582, 0.633, 0.684, 0.730, 0.771].map((f) => f * W);
    const colOf = (x) => {
      let best = 0, bd = Infinity;
      for (let j = 0; j < 5; j++) { const d = Math.abs(x - init[j]); if (d < bd) { bd = d; best = j; } }
      return best;
    };
    const lines = [];
    for (let c = 0; c < 5; c++) {
      const pts = numWords.filter((w) => colOf(w.xc) === c).map((w) => [w.yc, w.xc]).sort((a, b) => a[0] - b[0]);
      if (pts.length >= 8) {
        const lo = pts.slice(0, pts.length >> 1), hi = pts.slice(pts.length >> 1);
        const y1 = median(lo.map((p) => p[0])), x1 = median(lo.map((p) => p[1]));
        const y2 = median(hi.map((p) => p[0])), x2 = median(hi.map((p) => p[1]));
        const b = y2 !== y1 ? (x2 - x1) / (y2 - y1) : 0;
        lines.push([x1 - b * y1, b]);
      } else lines.push([init[c], 0]);
    }
    return lines;
  }
  function clusterBands(numWords, pitch) {
    const ys = numWords.map((w) => w.yc).sort((a, b) => a - b);
    if (!ys.length) return [];
    const bands = [];
    let cur = [ys[0]];
    for (let i = 1; i < ys.length; i++) {
      if (ys[i] - cur[cur.length - 1] > 0.6 * pitch) { bands.push(median(cur)); cur = [ys[i]]; }
      else cur.push(ys[i]);
    }
    bands.push(median(cur));
    return bands;
  }
  // Asigna palabras de una tira a las 5 columnas (por la línea de columna
  // predicha a esa altura). Devuelve [pedPz, surtPz, pedCj, surtCj, impreso].
  function parseStripWords(words, colLines, bandY, stripX0, stripW, stripHUp) {
    const list = words.filter((w) => w.yc >= 10 && w.yc <= stripHUp - 10);
    const vals = {};
    for (const w of list) {
      const imgx = stripX0 + w.xc / 2;
      const cents = colLines.map(([a, b]) => a + b * bandY);
      let c = 0, bd = Infinity;
      for (let j = 0; j < 5; j++) { const d = Math.abs(imgx - cents[j]); if (d < bd) { bd = d; c = j; } }
      if (bd > 0.035 * stripW) continue;
      const n = normNumToken(w.text);
      if (n === null) continue;
      if (!(c in vals) || Math.abs(imgx - cents[c]) < Math.abs(vals[c][1] - cents[c])) vals[c] = [n, imgx];
    }
    return [0, 1, 2, 3, 4].map((c) => (c in vals ? vals[c][0] : null));
  }

  /* ---------- OCR: preparación de imagen y worker ---------- */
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
  let _worker = null;
  async function getWorker(logger) {
    if (_worker) return _worker;
    _worker = await window.Tesseract.createWorker('spa+eng', 1, { logger: logger || undefined });
    return _worker;
  }
  async function recognizeWith(worker, image, params) {
    // Tesseract.js v5: setParameters para PSM / whitelist; reinitialize para idioma.
    if (params.lang) await worker.reinitialize(params.lang);
    const p = {};
    if (params.psm) p.tessedit_pageseg_mode = String(params.psm);
    if (params.whitelist) p.tessedit_char_whitelist = params.whitelist;
    else p.tessedit_char_whitelist = '';
    await worker.setParameters(p);
    const res = await worker.recognize(image);
    return res && res.data ? res.data : { words: [], text: '' };
  }
  // Dibuja la foto en un canvas con la rotación elegida, en escala de grises
  // y ampliada hasta 2x (tope 4096 px en el lado largo: a esa escala los
  // códigos de abajo sí se leen; a 1.5x se perdían renglones). Solo escala de
  // grises, SIN subir el contraste: un contraste 1.5 borra los códigos
  // chicos del final de la hoja (medido: 50/55 códigos con contraste,
  // 54/55 sin él, en la misma foto).
  function preprocessImage(img, rotation, targetLong) {
    const rad = (rotation * Math.PI) / 180;
    const swap = rotation === 90 || rotation === 270;
    const w = img.naturalWidth, h = img.naturalHeight;
    const longEdge = Math.max(w, h);
    const scale = Math.min(2, targetLong / longEdge);
    const cw = Math.round((swap ? h : w) * scale), ch = Math.round((swap ? w : h) * scale);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const x = cv.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
    x.imageSmoothingQuality = 'high';
    x.translate(cw / 2, ch / 2); x.rotate(rad); x.scale(scale, scale);
    x.drawImage(img, -w / 2, -h / 2);
    try {
      const d = x.getImageData(0, 0, cw, ch), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        p[i] = p[i + 1] = p[i + 2] = g;
      }
      x.putImageData(d, 0, 0);
    } catch (e) { /* canvas sin pixeles legibles */ }
    return cv;
  }
  function cropCanvas(cv, x0, y0, x1, y1) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(cv.width, Math.ceil(x1)); y1 = Math.min(cv.height, Math.ceil(y1));
    const out = document.createElement('canvas');
    out.width = Math.max(1, x1 - x0); out.height = Math.max(1, y1 - y0);
    out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }
  // Tira de un renglón: recorte de la zona numérica, ampliado 2x y enderezado
  // según la inclinación de la hoja (la línea de números sube a la derecha).
  function stripCanvas(fullCanvas, centreY, angleRad) {
    const W = fullCanvas.width, H = fullCanvas.height;
    const half = 20;
    const y0 = Math.max(0, Math.round(centreY - half)), y1 = Math.min(H, Math.round(centreY + half));
    const strip = cropCanvas(fullCanvas, 0.56 * W, y0, 0.845 * W, y1);
    const big = document.createElement('canvas');
    big.width = strip.width * 2; big.height = strip.height * 2;
    big.getContext('2d').drawImage(strip, 0, 0, big.width, big.height);
    if (Math.abs(angleRad) > 0.0005) {
      const rot = document.createElement('canvas');
      rot.width = big.width; rot.height = big.height;
      const x = rot.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, rot.width, rot.height);
      x.translate(rot.width / 2, rot.height / 2); x.rotate(angleRad);
      x.drawImage(big, -big.width / 2, -big.height / 2);
      return rot;
    }
    return big;
  }

  /* ---------- Escaneo completo de una hoja (posicional) ---------- */
  async function parseSheetFromImage(img, manualRotation, onProgress) {
    const prog = (msg, pct) => { if (onProgress) onProgress(msg, pct); };
    await loadTesseract();
    const worker = await getWorker((m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') prog('Leyendo hoja… ' + Math.round(m.progress * 100) + '%', null);
    });
    // 1) Orientación: pasada rápida a baja resolución; se queda la rotación
    //    que da más códigos (la foto suele venir de lado). Se prueban las
    //    tres: el texto de lado o de cabeza también produce "códigos" falsos
    //    (fragmentos de 4-6 dígitos), así que un umbral bajo para parar antes
    //    elegía la orientación equivocada. La buena da ~50 anclas; las
    //    malas, un puñado. La pasada rápida va a 1x (2048 px en el lado
    //    largo): a 800 px las letras miden ~6 px y Tesseract no lee ningún
    //    código en ninguna orientación.
    let bestRot = manualRotation, bestAnchors = -1, bestData = null;
    for (const extra of [0, 90, 270]) {
      const rot = (manualRotation + extra) % 360;
      const small = preprocessImage(img, rot, 2048);
      prog('Buscando la orientación de la hoja…', 0.05);
      const data = await recognizeWith(worker, small, { lang: 'spa+eng', psm: 6 });
      const words = wordsOf(data);
      const anchors = findAnchors(words, small.width);
      if (anchors.length > bestAnchors) { bestAnchors = anchors.length; bestRot = rot; bestData = { words, W: small.width }; }
      if (anchors.length >= 25) break;
    }
    prog('Leyendo hoja…', 0.1);
    // 2) Pase completo a 2x: códigos, descripciones, departamento.
    const full = preprocessImage(img, bestRot, 4096);
    const W = full.width, H = full.height;
    const fullData = await recognizeWith(worker, full, { lang: 'spa+eng', psm: 6 });
    const words = wordsOf(fullData);
    const medH = median(words.map((w) => w.h)) || 14;
    const anchors = findAnchors(words, W);
    if (!anchors.length) return { rows: [], rotation: bestRot, note: 'No se leyó ningún código. Prueba girando la foto, con más luz y la hoja completa.' };
    const gaps = [];
    for (let i = 0; i + 1 < anchors.length; i++) gaps.push(anchors[i + 1].y - anchors[i].y);
    const pitch = gaps.length ? median(gaps) : 2 * medH;
    const slope = fitSlope(anchors, words, W);
    assignDescriptions(anchors, words, W, slope, pitch);
    // 3) Pase numérico: recorte de la zona de números, solo dígitos.
    prog('Leyendo los números…', 0.35);
    const numCrop = cropCanvas(full, 0.55 * W, 0.04 * H, 0.86 * W, H);
    const numData = await recognizeWith(worker, numCrop, { lang: 'eng', psm: 6, whitelist: '0123456789.,' });
    const ox = 0.55 * W, oy = 0.04 * H;
    const numWords = wordsOf(numData)
      .filter((w) => w.h <= 2.2 * medH && w.xc >= 25)
      .map((w) => ({ ...w, xc: w.xc + ox, yc: w.yc + oy }))
      .filter((w) => normNumToken(w.text) !== null && w.xc >= 0.55 * W && w.xc <= 0.86 * W);
    const colLines = fitColumnLines(numWords, W);
    const bands = clusterBands(numWords, pitch).filter((b) => {
      const near = numWords.filter((w) => Math.abs(w.yc - b) <= 0.5 * pitch).length;
      const nearAnchor = Math.min(...anchors.map((a) => Math.abs(b - (a.y + slope * (2875 * (W / 4096) - a.codeX) - 10)))) || 1e9;
      return nearAnchor <= 0.8 * pitch || near >= 4;
    });
    // 4) Emparejar renglones (anclas) con bandas, con un desplazamiento suave
    //    que sigue la curvatura/perspectiva de la hoja.
    const pred = anchors.map((a) => a.y + slope * (0.70 * W - a.codeX));
    let offset = 0;
    const matched = new Map();
    const usedBands = new Set();
    for (let i = 0; i < anchors.length; i++) {
      const target = pred[i] + offset;
      let best = null, bestd = Infinity;
      for (const b of bands) {
        if (usedBands.has(b)) continue;
        const d = Math.abs(b - target);
        if (d < bestd) { bestd = d; best = b; }
      }
      if (best !== null && bestd <= 0.45 * pitch) {
        matched.set(i, best); usedBands.add(best);
        offset = 0.6 * offset + 0.4 * (best - pred[i]);
      }
    }
    const offPts = [...matched.entries()].map(([i, b]) => [anchors[i].y, b - pred[i]]).sort((a, b) => a[0] - b[0]);
    const offAt = (y) => {
      if (!offPts.length) return 0;
      if (y <= offPts[0][0]) return offPts[0][1];
      if (y >= offPts[offPts.length - 1][0]) return offPts[offPts.length - 1][1];
      for (let k = 0; k + 1 < offPts.length; k++) {
        const [y1, o1] = offPts[k], [y2, o2] = offPts[k + 1];
        if (y1 <= y && y <= y2) return o1 + (o2 - o1) * (y - y1) / (y2 - y1);
      }
      return offPts[offPts.length - 1][1];
    };
    // 5) Tiras por renglón: una pasada PSM 7 por renglón, solo dígitos.
    const angleRad = -Math.atan(slope);
    const stripX0 = 0.56 * W;
    const rows = [];
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const centre = matched.has(i) ? matched.get(i) : pred[i] + offAt(a.y);
      prog(`Leyendo renglón ${i + 1} de ${anchors.length}…`, 0.4 + (0.55 * i) / anchors.length);
      const strip = stripCanvas(full, centre, angleRad);
      const sData = await recognizeWith(worker, strip, { lang: 'eng', psm: 7, whitelist: '0123456789.,' });
      const vals = parseStripWords(wordsOf(sData), colLines, centre, stripX0, W, strip.height);
      const vr = validateRow({
        code: a.code, desc: a.desc, dept: a.dept,
        pedPz: vals[0], surtPz: vals[1], pedCj: vals[2], surtCj: vals[3], printed: vals[4],
        codeUncertain: !a.certain, review: null,
      });
      vr._y = centre;
      rows.push(vr);
    }
    // Bandas sin código legible: se agregan con el código en blanco para
    // corregirlo a mano (mejor que perder el producto).
    for (const b of bands) {
      if (usedBands.has(b)) continue;
      const near = numWords.filter((w) => Math.abs(w.yc - b) <= 0.5 * pitch).length;
      if (near < 3) continue;
      const strip = stripCanvas(full, b, angleRad);
      const sData = await recognizeWith(worker, strip, { lang: 'eng', psm: 7, whitelist: '0123456789.,' });
      const vals = parseStripWords(wordsOf(sData), colLines, b, stripX0, W, strip.height);
      if (vals.filter((v) => v !== null).length < 3) continue;
      const vr = validateRow({
        code: '', desc: '(sin descripción)', dept: '',
        pedPz: vals[0], surtPz: vals[1], pedCj: vals[2], surtCj: vals[3], printed: vals[4],
        codeUncertain: true, review: null,
      });
      vr._y = b;
      rows.push(vr);
    }
    // Orden de arriba a abajo y sin duplicar código (se queda el primer buen parseo).
    rows.sort((a, b) => (a._y || 0) - (b._y || 0));
    const seen = new Set();
    const deduped = [];
    for (const r of rows) {
      if (r.code && seen.has(r.code)) continue;
      if (r.code) seen.add(r.code);
      delete r._y;
      deduped.push(r);
    }
    prog('Hoja leída.', 1);
    return { rows: deduped, rotation: bestRot, note: '' };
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
  // Las filas viejas (v3.5) no traen notes/flag: se revalidan al cargar.
  state.rows = state.rows.map((r) => {
    const v = validateRow(r);
    v.review = r.review || null;
    return v;
  });
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* lleno */ } };

  let pendingRows = [];   // filas de la(s) hoja(s) leída(s), aún no confirmadas con Listo
  let pendingPages = 0;
  let currentImage = null; // dataURL de la foto actual
  let rotation = 0;        // rotación manual de la vista previa: 0, 90, 180, 270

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

  /* ---------- Tabla tipo Excel (una sola, como la hoja impresa) ---------- */
  // Filas visibles: confirmadas + pendientes (las pendientes llevan la marca
  // "nueva" y se confirman con Listo). El filtro y el orden aplican a todas.
  function displayRows() {
    const q = ($('#fr-filter').value || '').trim().toLowerCase();
    let list = state.rows.map((r, i) => ({ r, i, pending: false }));
    list = list.concat(pendingRows.map((r, i) => ({ r, i, pending: true })));
    if (q) list = list.filter(({ r }) => (r.desc || '').toLowerCase().includes(q) || (r.code || '').includes(q) || (r.dept || '').toLowerCase().includes(q));
    const sort = $('#fr-sort').value;
    if (sort === 'name') list.sort((a, b) => (a.r.desc || '').localeCompare(b.r.desc || '', 'es'));
    else if (sort === 'best') list.sort((a, b) => (computeFill(b.r) ?? -1) - (computeFill(a.r) ?? -1));
    else if (sort === 'pedDesc') list.sort((a, b) => (num(b.r.pedPz) ?? -1) - (num(a.r.pedPz) ?? -1));
    else if (sort === 'pedAsc') list.sort((a, b) => (num(a.r.pedPz) ?? Infinity) - (num(b.r.pedPz) ?? Infinity));
    else list.sort((a, b) => (computeFill(a.r) ?? 101) - (computeFill(b.r) ?? 101));
    return list;
  }
  function reviewText(r) {
    const rev = r.review || null;
    if (!rev) return '—';
    if (rev.type === 'ok') return 'OK';
    return rev.value < 0 ? '-' + Math.abs(rev.value) : '+' + rev.value;
  }
  function renderTable() {
    const all = state.rows.concat(pendingRows);
    const s = summary(all);
    const has = all.length > 0;
    $('#fr-table-sec').hidden = !has && !pendingRows.length;
    if (!has) { $('#fr-summary').innerHTML = ''; $('#fr-tbody').innerHTML = ''; $('#fr-empty').hidden = false; renderPendingBar(); return; }
    $('#fr-empty').hidden = true;
    $('#fr-summary').innerHTML = `
      <div class="fr-sum-grid">
        <div class="fr-sum"><span class="fr-sum-n">${s.count}</span><span class="fr-sum-l">productos</span></div>
        <div class="fr-sum"><span class="fr-sum-n">${s.ped}</span><span class="fr-sum-l">ped. PZ total</span></div>
        <div class="fr-sum"><span class="fr-sum-n">${s.surt}</span><span class="fr-sum-l">surt. PZ total</span></div>
        <div class="fr-sum"><span class="fr-sum-n ${fillClass(s.overall)}">${fmtFill(s.overall)}</span><span class="fr-sum-l">fill rate general</span></div>
        <div class="fr-sum"><span class="fr-sum-n ${s.below ? 'fr-bad' : 'fr-ok'}">${s.below}</span><span class="fr-sum-l">con menos de 100%</span></div>
      </div>
      ${s.worst.length ? `<div class="mm" style="margin-top:8px">Peores: ${s.worst.map((w) => `${esc(w.r.desc)} (${fmtFill(w.f)})`).join(' · ')}</div>` : '<div class="mm" style="margin-top:8px">Todo llegó al 100% 🎉</div>'}
      <div class="mm" style="margin-top:4px">Revisión: ${all.filter((x) => x.review && x.review.type === 'ok').length} OK ✓ · ${all.filter((x) => x.review && x.review.type === 'diff').length} con diferencia · ${all.filter((x) => x.needsReview).length} filas en amarillo por corregir</div>`;
    const list = displayRows();
    $('#fr-tbody').innerHTML = list.length ? list.map(({ r, i, pending }) => {
      const f = computeFill(r);
      const rev = r.review || null;
      const revLabel = !rev ? 'Revisar' : (rev.type === 'ok' ? '✓' : (rev.value < 0 ? '-' + Math.abs(rev.value) : '+' + rev.value));
      const revCls = !rev ? 'st-none' : (rev.type === 'ok' ? 'st-ok' : 'st-diff');
      const key = pending ? `data-pi="${i}"` : `data-i="${i}"`;
      const tags = [
        pending ? '<span class="fr-tag tag-new">nueva</span>' : '',
        r.needsReview ? '<span class="fr-tag tag-rev">revisar</span>' : '',
        r.flag ? '<span class="fr-tag tag-flag">⚠ impreso</span>' : '',
      ].join(' ');
      return `<tr class="${r.needsReview ? 'fr-need' : ''}${pending ? ' fr-pend' : ''}" ${key}>
        <td class="c-code" data-field="code">${esc(r.code) || '<span class="fr-miss">sin código</span>'}</td>
        <td class="c-desc" data-field="desc">${esc(r.desc)} ${tags}</td>
        <td class="c-num" data-field="pedPz">${fmtNum(r.pedPz)}</td>
        <td class="c-num" data-field="surtPz">${fmtNum(r.surtPz)}</td>
        <td class="c-num" data-field="pedCj">${fmtNum(r.pedCj)}</td>
        <td class="c-num" data-field="surtCj">${fmtNum(r.surtCj)}</td>
        <td class="c-fill ${fillClass(f)}">${fmtFill(f)}</td>
        <td class="c-rev"><button class="fr-review ${revCls}" data-rev ${pending ? 'data-rev-pi' : ''}>${revLabel}</button></td>
        <td class="c-del"><button class="fr-del" data-del aria-label="Borrar ${esc(r.desc)}">×</button></td>
      </tr>`;
    }).join('') : '<tr><td colspan="9" class="fr-nomatch">Nada coincide con ese filtro.</td></tr>';
    renderPendingBar();
  }
  function renderPendingBar() {
    const bar = $('#fr-pending-bar');
    if (!pendingRows.length) { bar.hidden = true; return; }
    bar.hidden = false;
    const need = pendingRows.filter((r) => r.needsReview).length;
    $('#fr-pending-summary').innerHTML = `Hoja ${pendingPages} leída: <b>${pendingRows.length} productos</b> en total en este reporte (${need} en amarillo para revisar). ${pendingPages > 1 ? 'Ya llevas ' + pendingPages + ' hojas.' : ''} Toca cualquier celda para corregirla.`;
  }

  /* ---------- Fusión (Listo): agrega pendientes, sin duplicar código ---------- */
  function mergePending() {
    const byCode = new Map(state.rows.map((r) => [r.code, r]));
    let added = 0, updated = 0;
    pendingRows.forEach((r) => {
      if (r.code && byCode.has(r.code)) {
        const idx = state.rows.findIndex((x) => x.code === r.code);
        const oldReview = state.rows[idx].review || null; // la marca de revisión no se pierde al re-escanear
        state.rows[idx] = r;
        if (!r.review && oldReview) state.rows[idx].review = oldReview;
        updated++;
      } else { state.rows.push(r); added++; }
    });
    state.pages += pendingPages;
    state.updatedAt = new Date().toISOString();
    pendingRows = []; pendingPages = 0;
    persist();
    return { added, updated };
  }

  /* ---------- Edición en la celda (tocar y corregir) ---------- */
  function rowOfCell(td) {
    const tr = td.closest('tr');
    if (!tr) return null;
    if (tr.hasAttribute('data-pi')) return { r: pendingRows[Number(tr.dataset.pi)], pending: true, idx: Number(tr.dataset.pi) };
    if (tr.hasAttribute('data-i')) return { r: state.rows[Number(tr.dataset.i)], pending: false, idx: Number(tr.dataset.i) };
    return null;
  }
  function startCellEdit(td) {
    const field = td.dataset.field;
    if (!field) return;
    const target = rowOfCell(td);
    if (!target || !target.r) return;
    if (td.querySelector('input')) return;
    const r = target.r;
    const cur = field === 'code' || field === 'desc' ? (r[field] || '') : (r[field] === null || r[field] === undefined ? '' : String(r[field]));
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = (field === 'code' || field === 'desc') ? 'text' : 'decimal';
    input.value = cur;
    input.className = 'fr-cell-edit';
    input.setAttribute('aria-label', 'Editar ' + field);
    td.textContent = '';
    td.appendChild(input);
    input.focus();
    input.select();
    let done = false;
    const commit = (save) => {
      if (done) return;
      done = true;
      if (save) {
        const v = input.value.trim();
        if (field === 'code' || field === 'desc') {
          r[field] = v || r[field];
        } else {
          r[field] = v === '' ? null : num(v);
        }
        // Revalidar la fila completa (el fill se recalcula y la marca amarilla se actualiza).
        const rev = r.review || null;
        const v2 = validateRow(r);
        Object.assign(r, v2);
        r.review = rev;
        if (!target.pending) persist();
      }
      renderTable();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Escape') { e.preventDefault(); commit(false); }
      e.stopPropagation();
    });
    input.addEventListener('blur', () => commit(true));
    input.addEventListener('click', (e) => e.stopPropagation());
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
    if (!ex) { renderTable(); if (state.rows.length || pendingRows.length) $('#fr-table-sec').hidden = false; }
  }

  /* ---------- OCR: flujo de escaneo ---------- */
  function ocrProgress(msg, pct) {
    const p = $('#fr-progress'), bar = $('.fr-bar');
    if (p) { p.hidden = false; p.textContent = msg; }
    if (bar) bar.hidden = false;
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
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('No se pudo abrir la foto.')); img.src = currentImage; });
      const parsed = await parseSheetFromImage(img, rotation, (m, pct) => ocrProgress(m, pct));
      if (!parsed.rows.length) {
        msg.hidden = false;
        msg.textContent = parsed.note || 'No se leyó ningún producto. Prueba girando la foto, con más luz y la hoja completa.';
        return;
      }
      // Sin duplicar código dentro del mismo reporte (ni con lo ya confirmado).
      const have = new Set(state.rows.map((r) => r.code).concat(pendingRows.map((r) => r.code)));
      const fresh = parsed.rows.filter((r) => !r.code || !have.has(r.code));
      pendingRows = pendingRows.concat(fresh);
      pendingPages += 1;
      $('#fr-preview-wrap').hidden = true;
      currentImage = null; rotation = 0;
      $('#fr-table-sec').hidden = false;
      renderTable();
      const need = fresh.filter((r) => r.needsReview).length;
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = `Hoja leída: ${fresh.length} productos (${need} en amarillo para revisar). Toca la celda para corregir.`; setTimeout(() => t.classList.remove('show'), 5000); }
      document.getElementById('fr-table-sec').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      msg.hidden = false;
      msg.textContent = 'No se pudo leer la hoja: ' + (e && e.message ? e.message : e) + ' El escaneo necesita internet la primera vez.';
    } finally {
      btn.disabled = false;
      setTimeout(() => { const p = $('#fr-progress'); if (p) p.hidden = true; const b = $('.fr-bar'); if (b) b.hidden = true; }, 1200);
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

  /* ---------- Revisión con teclado numérico propio ---------- */
  let kpIndex = -1, kpPending = false, kpTyped = '', kpNeg = false;
  function signedTyped() {
    if (kpTyped === '') return '—';
    return (kpNeg ? '-' : '+') + kpTyped;
  }
  function renderKeypad() {
    const r = kpPending ? pendingRows[kpIndex] : state.rows[kpIndex];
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
  function openKeypad(index, pending) {
    const r = pending ? pendingRows[index] : state.rows[index];
    if (!r) return;
    kpIndex = index; kpPending = !!pending;
    if (r.review && r.review.type === 'diff') {
      kpTyped = String(Math.abs(r.review.value));
      kpNeg = r.review.value < 0;
    } else {
      kpTyped = ''; kpNeg = false;
    }
    renderKeypad();
    $('#m-fr-keypad').classList.add('open');
  }
  function closeKeypad() { $('#m-fr-keypad').classList.remove('open'); kpIndex = -1; kpPending = false; kpTyped = ''; kpNeg = false; }
  function confirmKeypad() {
    const r = kpPending ? pendingRows[kpIndex] : state.rows[kpIndex];
    if (!r) { closeKeypad(); return; }
    // Sin número = OK verde. Con número: -N = faltante, +N = sobrante (rojo).
    r.review = kpTyped === '' ? { type: 'ok' } : { type: 'diff', value: (kpNeg ? -1 : 1) * parseInt(kpTyped, 10) };
    if (!kpPending) persist();
    closeKeypad(); renderTable();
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
      $('#fr-table-sec').hidden = false;
      renderTable();
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = `Reporte listo: ${state.rows.length} productos (${res.added} nuevos, ${res.updated} actualizados).`; setTimeout(() => t.classList.remove('show'), 4500); }
      document.getElementById('fr-table-sec').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#fr-btn-discard').addEventListener('click', () => { pendingRows = []; pendingPages = 0; renderTable(); });

    $('#fr-btn-sample').addEventListener('click', () => {
      state.rows = SAMPLE.map((r) => validateRow({ ...r, codeUncertain: false }));
      state.pages = 1; state.updatedAt = new Date().toISOString();
      persist();
      $('#fr-table-sec').hidden = false;
      renderTable();
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = 'Datos de ejemplo cargados (9 productos, uno al 80%).'; setTimeout(() => t.classList.remove('show'), 4500); }
    });

    // Si el escaneo pierde un renglón (foto cortada o código ilegible), el
    // usuario lo agrega a mano: fila en amarillo, se llena tocando las celdas.
    $('#fr-btn-add').addEventListener('click', () => {
      state.rows.push(validateRow({ code: '', desc: '', dept: '', pedPz: null, surtPz: null, pedCj: null, surtCj: null, printed: null, codeUncertain: true, review: null }));
      persist();
      $('#fr-table-sec').hidden = false;
      renderTable();
      const t = $('#toast');
      if (t) { t.className = 'toast show ok'; t.textContent = 'Fila agregada en amarillo: toca las celdas para llenarla.'; setTimeout(() => t.classList.remove('show'), 4500); }
    });

    $('#fr-filter').addEventListener('input', renderTable);
    $('#fr-sort').addEventListener('change', renderTable);
    $('#fr-tbody').addEventListener('click', (e) => {
      const revBtn = e.target.closest('[data-rev]');
      if (revBtn) {
        const tr = revBtn.closest('tr');
        if (tr.hasAttribute('data-pi')) openKeypad(Number(tr.dataset.pi), true);
        else if (tr.hasAttribute('data-i')) openKeypad(Number(tr.dataset.i), false);
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        const tr = del.closest('tr');
        if (tr.hasAttribute('data-pi')) { pendingRows.splice(Number(tr.dataset.pi), 1); renderTable(); }
        else if (tr.hasAttribute('data-i')) { state.rows.splice(Number(tr.dataset.i), 1); persist(); renderTable(); }
        return;
      }
      const td = e.target.closest('td[data-field]');
      if (td) startCellEdit(td);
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
      const r = kpPending ? pendingRows[kpIndex] : state.rows[kpIndex];
      if (r) { r.review = null; if (!kpPending) persist(); }
      closeKeypad(); renderTable();
    });
    document.querySelectorAll('#m-fr-keypad [data-close]').forEach((b) => b.addEventListener('click', closeKeypad));

    $('#fr-btn-txt').addEventListener('click', exportTxt);
    $('#fr-btn-img').addEventListener('click', exportImg);
    $('#fr-btn-clear').addEventListener('click', () => $('#m-fr-clear').classList.add('open'));
    $('#fr-clear-ok').addEventListener('click', () => {
      state.rows = []; state.pages = 0; state.updatedAt = null;
      persist(); renderTable();
      $('#m-fr-clear').classList.remove('open');
      $('#fr-table-sec').hidden = true;
    });
    document.querySelectorAll('#m-fr-clear [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('.overlay').classList.remove('open')));
  }

  bind();
  renderTable();

  window.__fillrate = {
    parseSheetFromImage, validateRow, computeFill, summary, state, SAMPLE,
    mergePending, switchTab, renderTable, reviewText, openKeypad,
    get pendingRows() { return pendingRows; },
    setPending(rows) { pendingRows = rows; pendingPages = 1; renderTable(); },
  };
})();
