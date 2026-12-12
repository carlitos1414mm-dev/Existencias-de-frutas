(() => {
  'use strict';
  const P = window.Parser;

  /* ---------- Datos base ---------- */
  const BASE = ["MANGO ATAULFO KG.", "UVA BLANCA", "UVA ROJA", "FRESA EN DOMO 454 GR", "PIÑA MIEL KG", "PLATANO EXPORTACION KG", "TOMATE SALADET KG", "PAPA MORENA KG.", "SANDIA KG.", "AGUACATE KG", "MELON CHINO KG", "NOPALITOS KG", "CEBOLLA BLANCA KG", "LECHUGA PZA", "CEBOLLITAS DE RABO MANOJO", "ZANAHORIA KG", "NARANJA KG", "MANZANA CHAVALINA 600", "HOJAS P/TAMAL", "MANDARINA", "GUAYABA KG", "CHILE COLORIN"];
  const BASE_PZS = { "FRESA EN DOMO 454 GR": 96, "TOMATE SALADET KG": 63, "PLATANO EXPORTACION KG": 42, "PAPA MORENA KG.": 42 };
  const KEY = 'existencias_frutas_v1';
  const CONT_KEY = 'existencias_frutas_cont';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Estado persistente ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return { custom: s.custom || [], pzs: s.pzs || {}, caps: s.caps || {}, selected: s.selected || null };
    } catch (e) { /* sin datos */ }
    return { custom: [], pzs: {}, caps: {}, selected: null };
  }
  const state = load();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* lleno o bloqueado */ } };

  const names = () => {
    const seen = new Set(BASE), out = [...BASE];
    state.custom.forEach((n) => { if (!seen.has(n)) { seen.add(n); out.push(n); } });
    return out;
  };
  const palletOf = (n) => (n in state.pzs ? state.pzs[n] : (n in BASE_PZS ? BASE_PZS[n] : 0));
  if (!state.selected || !names().includes(state.selected)) state.selected = BASE[0];

  /* ---------- Borrador del formulario ---------- */
  let draft = { pal: '', loose: '', list: [] };
  const resetDraft = () => { draft = { pal: '', loose: '', list: [] }; };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  function hasDraftInput() {
    return draft.pal !== '' || draft.loose !== '' || draft.list.length > 0;
  }
  function draftTotal() {
    const pz = palletOf(state.selected);
    const loose = sum(draft.list) + (parseInt(draft.loose) || 0);
    return pz > 0 ? (parseInt(draft.pal) || 0) * pz + loose : loose;
  }

  /* ---------- Fecha y hora ---------- */
  const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  function dateEs(d) {
    const parts = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d);
    const g = (t) => (parts.find((p) => p.type === t) || {}).value || '';
    return `${cap1(g('weekday'))}, ${g('day')} De ${cap1(g('month'))} De ${g('year')}`;
  }
  const dateEn = (d) => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  function timeEs(d) {
    return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
      .replace(/\s*a\.\s*m\./i, ' a.m.').replace(/\s*p\.\s*m\./i, ' p.m.').toLowerCase();
  }
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function tick() {
    const d = new Date();
    $('#date').textContent = dateEs(d);
    $('#time').textContent = timeEs(d);
    $('#sh-date').textContent = dateEn(d);
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, kind, heard, ms) {
    const t = $('#toast');
    t.className = 'toast show' + (kind ? ' ' + kind : '');
    t.innerHTML = (heard ? `<span class="h">🎤 ${esc(heard)}</span>` : '') + esc(msg);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 4500);
    if (kind === 'ok' && navigator.vibrate) navigator.vibrate(25);
  }

  /* ---------- Render ---------- */
  function renderSelect() {
    const sel = $('#sel');
    sel.innerHTML = names().map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    sel.value = state.selected;
  }
  /* v3.9: chip VERDE cuando la fruta ya está anotada hoy. "Hoy" es la
     lista del día de la app: state.caps (lo que se ve en la tabla de
     abajo), que solo se vacía con "Limpiar día". La marca es en vivo:
     renderChips se vuelve a llamar en cada cambio de caps (guardar,
     borrar de la tabla, limpiar día, captura por voz), así el chip
     cambia de color sin recargar. */
  function isSavedToday(n) { return n in state.caps; }
  function renderChips() {
    const q = P.norm($('#search').value);
    const list = names().filter((n) => !q || P.norm(n).includes(q));
    $('#chips').innerHTML = list.map((n) => `<button class="chip${n === state.selected ? ' act' : ''}${isSavedToday(n) ? ' saved' : ''}" data-n="${esc(n)}">${esc(n)}</button>`).join('');
    const act = $('#chips .act');
    if (act && act.scrollIntoView) act.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function renderEntry() {
    const name = state.selected, pz = palletOf(name), box = $('#entry');
    if (pz > 0) {
      box.innerHTML = `
        <div class="grid3">
          <label class="lbl">Tarimas<input id="in-pal" class="field" type="number" inputmode="numeric" placeholder="0"></label>
          <label class="lbl">Pz sueltas<input id="in-loose" class="field" type="number" inputmode="numeric" placeholder="0"></label>
          <button id="btn-add" class="plus" aria-label="Agregar sueltas">+</button>
        </div>
        <div class="meta"><span>1 tarima = ${pz} pz</span><span>•</span><button class="link" id="btn-edit">editar</button></div>
        <div id="sumbox"></div>
        <div class="total" id="total"></div>`;
    } else {
      box.innerHTML = `
        <div class="grid1">
          <label class="lbl">Piezas (Pz)<input id="in-loose" class="field" type="number" inputmode="numeric" placeholder="0"></label>
          <button id="btn-add" class="plus" aria-label="Agregar piezas">+</button>
        </div>
        <button class="link small-link" id="btn-edit">definir tarima</button>
        <div id="sumbox"></div>
        <div class="total" id="total"></div>`;
    }
    if ($('#in-pal')) $('#in-pal').value = draft.pal;
    $('#in-loose').value = draft.loose;
    updateDraftUI();
  }
  function updateDraftUI() {
    const pz = palletOf(state.selected);
    const loose = parseInt(draft.loose) || 0;
    const tot = draftTotal();
    const lsum = sum(draft.list) + loose;
    const sb = $('#sumbox');
    if (sb) {
      if (draft.list.length || loose > 0) {
        const pills = draft.list.map((v, i) => `<span class="pill">${v}<button data-i="${i}" aria-label="Quitar">×</button></span>`).join('');
        const plus = loose > 0 ? (draft.list.length ? `<span class="hint">+ ${loose}</span>` : `<span class="hint">${loose} pz (enter o +)</span>`) : '';
        const eq = draft.list.length && lsum > 0 ? `<span class="eq">= ${lsum} pz</span>` : '';
        sb.innerHTML = `<div class="sumbox"><div class="sumline">${pills}${plus}${eq}</div>${draft.list.length ? '<button class="link" id="btn-clr-loose" style="margin-top:8px">Limpiar sueltas</button>' : ''}</div>`;
      } else sb.innerHTML = '';
    }
    const t = $('#total');
    if (t) t.innerHTML = pz > 0
      ? `Total: <b>${tot} pz</b> = ${parseInt(draft.pal) || 0}×${pz} + ${lsum}`
      : `Total: <b>${tot} pz</b>`;
    $('#btn-save').disabled = !(tot > 0 || (tot === 0 && hasDraftInput()));
  }
  function items() {
    const order = names();
    return Object.entries(state.caps).filter(([, q]) => q >= 0).map(([name, qty]) => ({ name, qty })).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  }
  function renderTable() {
    const rows = items();
    $('#rows').innerHTML = rows.length
      ? rows.map((r) => `<div class="sr"><div class="n">${esc(r.name)}</div><div class="q"><span>${r.qty}</span><button data-del="${esc(r.name)}" aria-label="Borrar ${esc(r.name)}">×</button></div></div>`).join('')
      : '<div class="sr empty"><div class="n">—</div><div class="q">—</div></div>';
  }

  /* ---------- Acciones ---------- */
  function setSelected(name) {
    state.selected = name;
    resetDraft();
    persist();
    renderSelect(); renderChips(); renderEntry();
  }
  function addLoose() {
    const v = parseInt(draft.loose);
    if (!v || v <= 0) return;
    draft.list.push(v);
    draft.loose = '';
    $('#in-loose').value = '';
    updateDraftUI();
    $('#in-loose').focus();
  }
  function saveDraft() {
    const tot = draftTotal();
    if (tot < 0 || (tot === 0 && !hasDraftInput())) return false;
    state.caps[state.selected] = tot;
    resetDraft(); persist(); renderEntry(); renderTable(); renderChips();
    return true;
  }
  function addFruit(name, pz) {
    const up = name.trim().toUpperCase();
    if (!up) return null;
    const found = names().find((n) => n.toLowerCase() === up.toLowerCase());
    if (found) { setSelected(found); return found; }
    state.custom.push(up);
    if (pz > 0) state.pzs[up] = pz;
    setSelected(up);
    return up;
  }
  function clearDay() { state.caps = {}; persist(); renderTable(); renderChips(); }

  /* ---------- Exportar ---------- */
  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportTxt() {
    const lines = [dateEn(new Date()), 'EXISTENCIAS DE FRUTAS', '', 'DESCRIPCION | CANTIDAD'];
    items().forEach((r) => lines.push(`${r.name} | ${r.qty}`));
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const fn = `existencias-${ymd(new Date())}.txt`;
    shareOrDownload(fn, blob, 'text/plain');
  }
  function buildCanvas() {
    const rows = items();
    const W = 760, ROW = 34, H = 104 + (rows.length || 1) * ROW + 24, S = 2;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const x = cv.getContext('2d');
    x.scale(S, S);
    const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#000'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, W - 1, H - 1);
    x.textBaseline = 'middle'; x.textAlign = 'center';
    x.fillStyle = '#000'; x.font = `700 16px ${FONT}`; x.fillText(dateEn(new Date()), W / 2, 27);
    x.fillStyle = '#808080'; x.fillRect(0, 38, W, 34);
    x.fillStyle = '#fff'; x.font = `700 13px ${FONT}`; x.fillText('EXISTENCIAS DE FRUTAS', W / 2, 56);
    const top = 72, split = 516.8;
    x.fillStyle = '#2e2e2e'; x.fillRect(0, top, W, 32);
    x.fillStyle = '#fff'; x.font = `700 11px ${FONT}`;
    x.textAlign = 'left'; x.fillText('DESCRIPCION', 16, top + 17);
    // v3.11: cantidad centrada en su columna (como en la app de Área 1),
    // en el encabezado y en cada renglón, para que se vea de un vistazo.
    const qtyCx = split + (W - split) / 2;
    x.textAlign = 'center'; x.fillText('CANTIDAD', qtyCx, top + 17);
    x.strokeStyle = '#000'; x.lineWidth = 0.6;
    const line = (x1, y1, x2, y2) => { x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
    if (!rows.length) {
      const y = top + 32; x.strokeRect(0, y, W, ROW); line(split, y, split, y + ROW);
    }
    rows.forEach((r, i) => {
      const y = top + 32 + i * ROW;
      line(0, y, W, y);
      if (i === rows.length - 1) line(0, y + ROW, W, y + ROW);
      line(split, y, split, y + ROW);
      x.fillStyle = '#000'; x.font = `400 12px ${FONT}`; x.textAlign = 'left';
      let n = r.name; if (n.length > 46) n = n.slice(0, 44) + '…';
      x.fillText(n, 16, y + 18);
      x.textAlign = 'center'; x.font = `800 15px ${FONT}`;
      x.fillText(String(r.qty), qtyCx, y + 18);
    });
    return cv;
  }
  function exportImg() {
    const fn = `existencias-${ymd(new Date())}.png`;
    buildCanvas().toBlob((blob) => { if (blob) shareOrDownload(fn, blob, 'image/png'); }, 'image/png');
  }
  async function shareOrDownload(fn, blob, type) {
    try {
      const file = new File([blob], fn, { type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Existencias de frutas' });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // el usuario cerró el menú de compartir
    }
    download(fn, blob);
  }

  /* ---------- Modales ---------- */
  const openM = (id) => $('#' + id).classList.add('open');
  const closeAll = () => document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'));
  const isOpen = (id) => $('#' + id).classList.contains('open');

  /* ---------- Comandos (texto o voz) ---------- */
  function handleText(text, fromVoice) {
    const ctx = { names: names(), selected: state.selected, modal: isOpen('m-clear') ? 'clear' : null };
    const it = P.parseCommand(text, ctx);
    run(it, text);
  }
  function run(it, heard) {
    const ok = (m) => toast(m, 'ok', heard);
    const err = (m) => toast(m, 'err', heard);
    switch (it.type) {
      case 'empty': return;
      case 'help': openM('m-help'); return;
      case 'confirm': clearDay(); closeAll(); return ok('Día limpiado');
      case 'cancel': closeAll(); return ok('Cancelado');
      case 'clearDay': openM('m-clear'); return toast('¿Limpiar el día? Di "confirmar" o "cancelar"', null, heard, 8000);
      case 'exportImg': exportImg(); return ok('Exportando imagen…');
      case 'exportTxt': exportTxt(); return ok('Exportando texto…');
      case 'clearForm': resetDraft(); renderEntry(); return ok('Formulario limpio');
      case 'save': return saveDraft() ? ok(`Guardado: ${state.selected}`) : err('No hay nada que guardar');
      case 'ambiguous': return err(`¿Cuál? ${it.options.join(' o ')}`);
      case 'unknown': return err('No entendí. Ejemplo: "mango 3 tarimas y 20 piezas"');
      case 'select': setSelected(it.name); return ok(`Seleccionado: ${it.name}`);
      case 'newFruit': {
        const n = addFruit(it.name, it.pz);
        return n ? ok(`Fruta: ${n}${it.pz ? ` (tarima ${it.pz} pz)` : ''}`) : err('Falta el nombre');
      }
      case 'setPallet':
        state.pzs[it.name] = it.pz; persist();
        if (it.name === state.selected) renderEntry();
        return ok(`${it.name}: 1 tarima = ${it.pz} pz`);
      case 'delete':
        if (!(it.name in state.caps)) return err(`${it.name} no tiene captura`);
        delete state.caps[it.name]; persist(); renderTable(); renderChips();
        return ok(`Borrado: ${it.name}`);
      case 'query': {
        const q = state.caps[it.name];
        return toast(q !== undefined ? `${it.name}: ${q} pz` : `${it.name}: sin captura`, null, heard);
      }
      case 'queryAll': {
        const r = items();
        return toast(r.length ? `${r.length} capturadas · total ${sum(r.map((x) => x.qty))} pz` : 'Sin capturas', null, heard);
      }
      case 'capture': {
        const pz = palletOf(it.name);
        if ((it.pallets > 0 || it.half) && pz <= 0) {
          setSelected(it.name);
          return err(`${it.name} no tiene tarima. Di: "la tarima de ... es 50"`);
        }
        const loose = sum(it.loose) + (it.half ? Math.round(pz / 2) : 0);
        const total = it.pallets * pz + loose;
        if (total < 0 || (total === 0 && !it.loose.length)) return err('Cantidad en cero');
        const prev = state.caps[it.name] || 0;
        const final = it.add ? prev + total : total;
        state.caps[it.name] = final;
        setSelected(it.name);
        renderTable();
        let d = it.pallets > 0 ? `${it.pallets}×${pz}${loose ? ` + ${loose}` : ''} = ${total}` : `${total}`;
        if (it.add && prev) d += ` (antes ${prev} → ${final})`;
        return ok(`${it.name}: ${d} pz`);
      }
    }
  }

  /* ---------- Voz ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false, wantOn = false, triedLocal = false, retryLocal = false;
  let cont = false;
  try { cont = localStorage.getItem(CONT_KEY) === '1'; } catch (e) { /* ignore */ }

  function micUI() {
    ['#btn-mic', '#fab'].forEach((s) => $(s).classList.toggle('on', listening));
    $('#btn-mic').textContent = listening ? '⏹ Escuchando…' : '🎤 Hablar';
  }
  function startRec() {
    if (!SR) return;
    rec = new SR();
    rec.lang = 'es-MX';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    if (triedLocal && 'processLocally' in rec) { try { rec.processLocally = true; } catch (e) { /* ignore */ } }
    rec.onstart = () => { listening = true; micUI(); toast('Escuchando…', null, null, 60000); };
    rec.onresult = (e) => {
      let interim = '', fin = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript; else interim += r[0].transcript;
      }
      if (fin) { $('#toast').classList.remove('show'); handleText(fin, true); }
      else if (interim) toast(interim, null, 'Escuchando…', 60000);
    };
    rec.onerror = (e) => {
      const er = e.error;
      if (er === 'not-allowed' || er === 'service-not-allowed') {
        wantOn = false; toast('Permiso de micrófono denegado. Actívalo en los ajustes del navegador.', 'err', null, 7000);
      } else if (er === 'network') {
        if (!triedLocal && 'processLocally' in SR.prototype) { triedLocal = true; retryLocal = true; return; }
        wantOn = false; toast('Sin internet: el reconocimiento de voz del teléfono lo necesita. Puedes escribir o usar el micrófono del teclado en el cuadro de arriba.', 'err', null, 8000);
      } else if (er === 'language-not-supported') {
        wantOn = false; toast('Idioma de voz no disponible sin internet.', 'err', null, 6000);
      } else if (er === 'audio-capture') {
        wantOn = false; toast('No se detectó micrófono.', 'err', null, 6000);
      }
    };
    rec.onend = () => {
      listening = false; micUI();
      if (wantOn && (cont || retryLocal)) {
        retryLocal = false;
        setTimeout(() => { if (wantOn && !listening) { try { startRec(); } catch (e) { wantOn = false; } } }, 300);
      } else {
        wantOn = false;
        if ($('#toast').textContent.startsWith('Escuchando')) $('#toast').classList.remove('show');
      }
    };
    try { rec.start(); } catch (e) { listening = false; wantOn = false; micUI(); }
  }
  function toggleMic() {
    if (!SR) {
      toast('Este navegador no tiene reconocimiento de voz. Usa Chrome (Android) o Safari (iPhone), o el micrófono del teclado en el cuadro de arriba.', 'err', null, 8000);
      $('#cmd').focus();
      return;
    }
    if (listening || wantOn) { wantOn = false; try { rec.stop(); } catch (e) { /* ignore */ } listening = false; micUI(); $('#toast').classList.remove('show'); return; }
    wantOn = true; triedLocal = false; startRec();
  }

  /* ---------- Eventos ---------- */
  function bind() {
    $('#btn-mic').addEventListener('click', toggleMic);
    $('#fab').addEventListener('click', toggleMic);
    // Calculadora flotante (v3.7): la bolita dorada abre la calculadora.
    $('#calc-fab').addEventListener('click', openCalc);
    $('#calc-close').addEventListener('click', closeCalc);
    $('#calc-use').addEventListener('click', calcUse);
    document.querySelectorAll('#m-calc .calc-key').forEach((b) => b.addEventListener('click', () => calcPress(b.dataset.k)));
    document.addEventListener('keydown', (e) => {
      if (!isOpen('m-calc')) return;
      if (/^[0-9.]$/.test(e.key)) { calcPress(e.key); }
      else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') { e.preventDefault(); calcPress(e.key); }
      else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); calcPress('='); }
      else if (e.key === 'Backspace') { e.preventDefault(); calcPress('del'); }
      else if (e.key === 'Escape') { closeCalc(); }
      else if (e.key.toLowerCase() === 'c') { calcPress('C'); }
    });
    $('#cont').checked = cont;
    $('#cont').addEventListener('change', (e) => { cont = e.target.checked; try { localStorage.setItem(CONT_KEY, cont ? '1' : '0'); } catch (x) { /* ignore */ } });
    const sendCmd = () => { const v = $('#cmd').value.trim(); if (!v) return; handleText(v, false); $('#cmd').value = ''; };
    $('#btn-send').addEventListener('click', sendCmd);
    $('#cmd').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendCmd(); } });
    $('#btn-help').addEventListener('click', () => openM('m-help'));

    $('#search').addEventListener('input', renderChips);
    $('#sel').addEventListener('change', (e) => setSelected(e.target.value));
    $('#chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      b.classList.add('pulse'); setTimeout(() => b.classList.remove('pulse'), 220);
      setSelected(b.dataset.n);
    });

    $('#entry').addEventListener('input', (e) => {
      if (e.target.id === 'in-pal') draft.pal = e.target.value;
      else if (e.target.id === 'in-loose') draft.loose = e.target.value;
      else return;
      updateDraftUI();
    });
    $('#entry').addEventListener('keydown', (e) => { if (e.target.id === 'in-loose' && e.key === 'Enter') { e.preventDefault(); addLoose(); } });
    $('#entry').addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('#btn-add')) addLoose();
      else if (t.closest('#btn-edit')) { $('#edit-name').textContent = state.selected; $('#edit-pz').value = palletOf(state.selected) || ''; openM('m-edit'); setTimeout(() => $('#edit-pz').focus(), 50); }
      else if (t.closest('#btn-clr-loose')) { draft.list = []; updateDraftUI(); }
      else if (t.closest('.pill button')) { draft.list.splice(Number(t.closest('.pill button').dataset.i), 1); updateDraftUI(); }
    });
    $('#btn-save').addEventListener('click', saveDraft);
    $('#btn-clear').addEventListener('click', () => { resetDraft(); renderEntry(); });

    $('#rows').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      delete state.caps[b.dataset.del]; persist(); renderTable(); renderChips();
    });
    $('#btn-txt').addEventListener('click', exportTxt);
    $('#btn-img').addEventListener('click', exportImg);
    $('#btn-day').addEventListener('click', () => openM('m-clear'));
    $('#clear-ok').addEventListener('click', () => { clearDay(); closeAll(); });

    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeAll));
    document.querySelectorAll('.overlay').forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) closeAll(); }));

    $('#edit-ok').addEventListener('click', () => {
      const v = parseInt($('#edit-pz').value);
      if (!v || v <= 0) return;
      state.pzs[state.selected] = v; persist(); closeAll(); renderEntry();
    });
    $('#new-has').addEventListener('change', (e) => { $('#new-pz-wrap').hidden = !e.target.checked; });
    $('#btn-new').addEventListener('click', () => { $('#new-name').value = ''; $('#new-pz').value = ''; $('#new-has').checked = false; $('#new-pz-wrap').hidden = true; openM('m-new'); setTimeout(() => $('#new-name').focus(), 50); });
    $('#new-ok').addEventListener('click', () => {
      const name = $('#new-name').value.trim();
      const has = $('#new-has').checked, pz = parseInt($('#new-pz').value) || 0;
      if (!name || (has && pz <= 0)) return;
      closeAll(); $('#search').value = ''; addFruit(name, has ? pz : 0);
    });
  }

  /* ---------- Calculadora flotante (v3.7) ---------- */
  // Básica y aparte del teclado de revisión: esa es solo para marcar filas
  // OK / faltante / sobrante. La calculadora es para cuando ya le agarró
  // a una tarima: filas × camas (ej.: 8 × 5 = 40). Sin internet, sin
  // guardar nada: al cerrar, la app queda como estaba (tabla y capturas
  // intactas) y al volver a abrir empieza en 0.
  const CALC_SYM = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  let calcCur = '0', calcPrev = null, calcOp = null, calcWait = false, calcExpr = '';
  const calcFmt = (n) => {
    if (!isFinite(n) || isNaN(n)) return 'Error';
    let r = Math.round(n * 1e10) / 1e10;
    let s = String(r);
    if (s.length > 12) s = Number(r).toPrecision(10).replace(/\.?0+$/, '');
    return s;
  };
  function calcShow() {
    const d = $('#calc-display'), e = $('#calc-expr');
    if (d) d.textContent = calcCur;
    if (e) e.textContent = calcExpr || ' ';
  }
  function calcCompute(a, op, b) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? NaN : a / b;
      default: return b;
    }
  }
  function calcPress(k) {
    if (calcCur === 'Error' && k !== 'C') calcCur = '0';
    if (/^[0-9]$/.test(k)) {
      if (calcWait) { calcCur = k; calcWait = false; }
      else if (calcCur === '0') calcCur = k;
      else if (calcCur.replace(/[^0-9]/g, '').length < 12) calcCur += k;
    } else if (k === '.') {
      if (calcWait) { calcCur = '0.'; calcWait = false; }
      else if (!calcCur.includes('.')) calcCur += '.';
    } else if (k === 'C') {
      calcCur = '0'; calcPrev = null; calcOp = null; calcWait = false; calcExpr = '';
    } else if (k === 'del') {
      if (!calcWait) {
        calcCur = calcCur.length > 1 ? calcCur.slice(0, -1) : '0';
        if (calcCur === '-' || calcCur === '') calcCur = '0';
      }
    } else if (k === '+' || k === '-' || k === '*' || k === '/') {
      if (calcOp && !calcWait && calcPrev !== null) {
        calcPrev = parseFloat(calcFmt(calcCompute(calcPrev, calcOp, parseFloat(calcCur))));
        calcCur = String(calcPrev);
      } else {
        calcPrev = parseFloat(calcCur);
      }
      calcOp = k; calcWait = true;
      calcExpr = `${calcFmt(calcPrev)} ${CALC_SYM[k]}`;
    } else if (k === '=') {
      if (calcOp === null || calcPrev === null) return;
      const b = parseFloat(calcCur);
      const res = calcFmt(calcCompute(calcPrev, calcOp, b));
      calcExpr = `${calcFmt(calcPrev)} ${CALC_SYM[calcOp]} ${calcFmt(b)} =`;
      calcCur = res; calcPrev = null; calcOp = null; calcWait = true;
    }
    calcShow();
  }
  function openCalc() {
    // Nunca junto con el teclado de revisión ni con otro modal: se cierra
    // lo que esté abierto (una marca de revisión sin confirmar se descarta,
    // la fila no cambia) y la calculadora abre sola.
    closeAll();
    calcCur = '0'; calcPrev = null; calcOp = null; calcWait = false; calcExpr = '';
    calcShow();
    openM('m-calc');
  }
  function closeCalc() { $('#m-calc').classList.remove('open'); }
  function calcUse() {
    // Si quedó una operación a medias (ej.: 8 × 5 sin =), se resuelve primero.
    if (calcOp !== null && calcPrev !== null && !calcWait) calcPress('=');
    const v = Math.round(parseFloat(calcCur));
    if (calcCur === 'Error' || !isFinite(v) || v < 0) { toast('Ese resultado no se puede usar en Pz', 'err'); return; }
    // El número cae en Pz sueltas de la fruta seleccionada; si estaba en
    // Fill Rate se cambia a Existencias para que se vea dónde quedó.
    if (window.__fillrate && window.__fillrate.switchTab) window.__fillrate.switchTab('existencias');
    closeCalc();
    const inp = $('#in-loose');
    if (!inp) return;
    draft.loose = String(v);
    inp.value = String(v);
    updateDraftUI();
    toast(`${v} pz en Pz sueltas`, 'ok');
  }
  window.__calc = {
    open: openCalc, close: closeCalc, press: calcPress, use: calcUse,
    display: () => $('#calc-display') && $('#calc-display').textContent,
    expr: () => $('#calc-expr') && $('#calc-expr').textContent,
    isOpen: () => isOpen('m-calc'),
  };

  /* ---------- Inicio ---------- */
  bind();
  renderSelect(); renderChips(); renderEntry(); renderTable(); micUI();
  tick(); setInterval(tick, 1000);
  if (!SR) $('#fab').style.opacity = '.55';

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  window.__app = { handleText, state }; // para pruebas
})();
