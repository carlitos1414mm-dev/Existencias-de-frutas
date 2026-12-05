/* Parser de comandos de voz (español) para Existencias de Frutas.
   Puro y sin DOM: se puede probar con Node. */
(function (root) {
  'use strict';

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9+\s]/g, ' ')
      .replace(/\+/g, ' mas ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const U = { cero: 0, uno: 1, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veintiuno: 21, veintiun: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
  const T = { veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  const H = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900 };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isNum = (w) => has(U, w) || has(T, w) || has(H, w) || w === 'mil';

  /* Convierte "tres tarimas y treinta y cinco" -> "3 tarimas y 35" */
  function numerize(tokens) {
    const out = [];
    let i = 0;
    while (i < tokens.length) {
      const w = tokens[i];
      if (!isNum(w)) { out.push(w); i++; continue; }
      let j = i, total = 0, cur = 0;
      while (j < tokens.length) {
        const t = tokens[j];
        if (has(H, t) && cur % 1000 < 100) { cur += H[t]; j++; }
        else if (has(T, t) && cur % 100 === 0) {
          cur += T[t]; j++;
          const nx = tokens[j + 1];
          if (tokens[j] === 'y' && has(U, nx) && U[nx] >= 1 && U[nx] <= 9) { cur += U[nx]; j += 2; }
        }
        else if (has(U, t) && cur % 100 === 0) { cur += U[t]; j++; }
        else if (t === 'mil' && (cur > 0 || total === 0)) { total += (cur || 1) * 1000; cur = 0; j++; }
        else break;
      }
      if (j === i) { out.push(w); i++; continue; }
      // "un/una/uno" sueltos solo cuentan si van antes de tarima/pieza
      if (j === i + 1 && (w === 'un' || w === 'una' || w === 'uno') && !/^(tarima|pieza|pz|suelta)/.test(tokens[j] || '')) {
        out.push(w); i = j; continue;
      }
      out.push(String(total + cur));
      i = j;
    }
    return out;
  }

  const STOP = new Set(['kg', 'pza', 'pzas', 'gr', 'p', 'de', 'en', 'con', 'la', 'el', 'del', 'y', 'pz']);
  const ALIAS = { jitomate: 'tomate', jitomates: 'tomate', banana: 'platano', bananas: 'platano', nopales: 'nopalitos', nopal: 'nopalitos', cebollita: 'cebollitas', cebollin: 'cebollitas', mandarinas: 'mandarina', tamal: 'tamal', hoja: 'hojas' };

  function tokensOf(name) {
    return norm(name).split(' ').filter((t) => t && !STOP.has(t) && !/^\d+$/.test(t));
  }
  function wordMatch(t, w) {
    if (/^\d+$/.test(w)) return false;
    if (w === t) return true;
    if (w.length >= 3 && t.length >= 3 && w.startsWith(t)) return true;
    if (w.length >= 4 && t.startsWith(w)) return true;
    return false;
  }

  /* Busca la fruta que más coincide con las palabras dichas */
  function matchFruit(names, words, selected) {
    let best = [], bestScore = 0;
    for (const n of names) {
      const toks = tokensOf(n);
      if (!toks.length) continue;
      let m = 0;
      for (const t of toks) if (words.some((w) => wordMatch(t, w))) m++;
      if (!m) continue;
      const score = m * 10 - (toks.length - m);
      if (score > bestScore) { bestScore = score; best = [n]; }
      else if (score === bestScore) best.push(n);
    }
    if (!best.length) return { name: null };
    if (best.length === 1) return { name: best[0] };
    if (selected && best.includes(selected)) return { name: selected };
    return { name: null, ambiguous: best };
  }

  function findFruit(ctx, text) {
    const words = text.split(' ').filter(Boolean);
    return matchFruit(ctx.names, words, ctx.selected);
  }

  function parseCommand(raw, ctx) {
    ctx = ctx || { names: [], selected: null, modal: null };
    const heard = norm(raw);
    if (!heard) return { type: 'empty' };
    const toks = numerize(heard.split(' ').map((w) => ALIAS[w] || w));
    const t = toks.join(' ');
    let m;

    // Confirmaciones del diálogo "limpiar día"
    if (ctx.modal === 'clear') {
      if (/\b(confirm\w*|si|acepto|aceptar|borrar|borra|dale|ok|okey)\b/.test(t)) return { type: 'confirm' };
      if (/\b(cancel\w*|no|nel|mejor no)\b/.test(t)) return { type: 'cancel' };
    }

    if (/^(ayuda|comandos|que puedo decir)/.test(t)) return { type: 'help' };

    if (/\b(limpiar|limpia|borrar|borra|vaciar|vacia|reiniciar|reinicia)\b.*\b(dia|todo|todas|capturas|lista)\b/.test(t)) return { type: 'clearDay' };

    const exportVerb = /\b(export\w*|descarg\w*|comparti\w*|manda\w*|genera\w*|saca\w*)\b/;
    if (exportVerb.test(t) && /\b(imagen|foto|png)\b/.test(t)) return { type: 'exportImg' };
    if (exportVerb.test(t) && /\b(texto|txt)\b/.test(t)) return { type: 'exportTxt' };
    if (/^(imagen|foto)$/.test(t)) return { type: 'exportImg' };
    if (/^(texto|txt)$/.test(t)) return { type: 'exportTxt' };

    if ((m = t.match(/^(?:nueva|nuevo|agrega|agregar|anade|anadir|crea|crear|registra|registrar)\s+(?:fruta|producto|verdura)\s+(.+)$/))) {
      let rest = m[1], pz = 0, pm;
      pm = rest.match(/(\d+)\s*(?:piezas?|pz|pzs)?\s*(?:por|x)\s*tarima|tarima\s+(?:de|es|son|trae|con)\s*(\d+)|(?:con|lleva)\s+tarima\s+(?:de\s+)?(\d+)/);
      if (pm) {
        pz = Number(pm[1] || pm[2] || pm[3]);
        rest = rest.replace(pm[0], ' ');
      }
      const name = rest.replace(/\b(con|lleva)\s+tarima\b/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
      if (!name) return { type: 'unknown', heard: raw };
      return { type: 'newFruit', name, pz };
    }

    if ((m = t.match(/^(?:borra|borrar|elimina|eliminar|quita|quitar|saca|sacar)\s+(.+)$/))) {
      const f = findFruit(ctx, m[1]);
      if (f.ambiguous) return { type: 'ambiguous', options: f.ambiguous };
      if (f.name) return { type: 'delete', name: f.name };
      return { type: 'unknown', heard: raw };
    }

    let pm = t.match(/tarima\s+(?:de|del)\s+(.+?)\s+(?:es|son|trae|tiene|lleva|vale)\s+(?:de\s+)?(\d+)/);
    let pfruit, pnum;
    if (pm) { pfruit = pm[1]; pnum = pm[2]; }
    else if ((pm = t.match(/(?:cambia|cambiar|pon|poner|ajusta|ajustar|define|definir|configura|configurar)\s+(?:la\s+)?tarima\s+(?:de|del)\s+(.+?)\s+(?:a|en|de|con)\s+(\d+)/))) { pfruit = pm[1]; pnum = pm[2]; }
    else if ((pm = t.match(/(\d+)\s+(?:piezas|pz|pzs)\s+por\s+tarima\s+(?:de|del|en)\s+(.+)/))) { pfruit = pm[2]; pnum = pm[1]; }
    if (pfruit) {
      const f = findFruit(ctx, pfruit);
      if (f.ambiguous) return { type: 'ambiguous', options: f.ambiguous };
      if (f.name && Number(pnum) > 0) return { type: 'setPallet', name: f.name, pz: Number(pnum) };
      return { type: 'unknown', heard: raw };
    }

    if ((m = t.match(/^(?:cuanto|cuantas|cuantos|dime|lee|leer|que hay|revisa|revisar)\b\s*(.*)$/))) {
      const f = findFruit(ctx, m[1]);
      if (f.ambiguous) return { type: 'ambiguous', options: f.ambiguous };
      return f.name ? { type: 'query', name: f.name } : { type: 'queryAll' };
    }

    if ((m = t.match(/^(?:selecciona|seleccionar|ve a|ir a|abre|abrir|busca|buscar|elige|elegir|cambia a)\s+(.+)$/))) {
      const f = findFruit(ctx, m[1]);
      if (f.ambiguous) return { type: 'ambiguous', options: f.ambiguous };
      if (f.name) return { type: 'select', name: f.name };
      return { type: 'unknown', heard: raw };
    }

    if (/^(limpiar|limpia|cancelar|cancela|reiniciar|reinicia)$/.test(t)) return { type: 'clearForm' };
    if (/^(guardar|guarda|listo|registrar|registra|capturar|captura)$/.test(t)) return { type: 'save' };

    // ---- Captura: fruta + tarimas + piezas ----
    const addMode = /^(agrega|agregar|suma|sumar|anade|anadir|mas)\b/.test(t);
    const body = t.replace(/^(agrega|agregar|suma|sumar|anade|anadir|mas|pon|poner|registra|registrar|captura|capturar|guarda|guardar|hay|tengo|son)\s+/, '');
    const f = findFruit(ctx, body);
    let name = f.name;
    if (f.ambiguous) return { type: 'ambiguous', options: f.ambiguous };
    if (!name && ctx.selected && /\d|tarima/.test(body)) name = ctx.selected;
    if (!name) return { type: 'unknown', heard: raw };

    let rest = ' ' + body + ' ';
    let pallets = 0, half = false;
    rest = rest.replace(/\bmedia\s+tarima\b/g, () => { half = true; return ' '; });
    rest = rest.replace(/(\d+)\s*tarimas?\b/g, (_, n) => { pallets += Number(n); return ' '; });
    const loose = (rest.match(/\d+/g) || []).map(Number);
    if (!pallets && !loose.length && !half) return { type: 'select', name };
    if ([pallets, ...loose].some((n) => n > 100000)) return { type: 'unknown', heard: raw };
    return { type: 'capture', name, pallets, loose, half, add: addMode };
  }

  const api = { norm, numerize, matchFruit, parseCommand };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Parser = api;
})(typeof window !== 'undefined' ? window : globalThis);
