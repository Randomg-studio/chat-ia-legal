// NormaGo · dictar la consulta por voz (v2, 28-nov-2026; mejoras compartidas con Elio).
// - Usa el reconocimiento de voz del propio navegador (español de Perú). El texto queda en la caja para revisarlo antes de
//   enviarlo; al enviar pasa por el mismo escudo de datos personales que lo escrito.
// - Escucha seguido y se detiene tras ~3 s de silencio o al tocar el micrófono.
// - Entiende signos dichos en voz («coma», «punto», «dos puntos», «signo de pregunta», «nueva línea»…) y escribe bien
//   el vocabulario jurídico (Código Civil, SUNAT, Casación, Tribunal Constitucional…).
// - APRENDE de tus correcciones SOLO en este equipo (normago-voz-aprende): si corriges lo mismo 2 veces, lo escribe bien solo.
//   Nunca aprende nombres propios, números ni etiquetas como [CLIENTE_A]. Nada de tu voz ni de lo aprendido sale de tu equipo.
(() => {
  const Reconocer = window.SpeechRecognition || window.webkitSpeechRecognition;
  const boton = document.getElementById('b-voz'), caja = document.getElementById('pregunta'), aviso = document.getElementById('aviso-datos');
  if (!boton || !caja) return;
  const decir = (t) => { if (!aviso) return; aviso.textContent = t; aviso.hidden = !t; };

  const SIGNOS = [
    [/\s*\b(punto y aparte|nueva l[ií]nea|nuevo p[aá]rrafo)\b\s*/gi, '\n'],
    [/\s*\bpunto y coma\b\s*/gi, '; '],
    [/\s*\bdos puntos\b\s*/gi, ': '],
    [/\s*\b(abre|abrir) (signo de )?(pregunta|interrogaci[oó]n)\b\s*/gi, ' ¿'],
    [/\s*\b(cierra|cerrar) (signo de )?(pregunta|interrogaci[oó]n)\b\s*/gi, '? '],
    [/\s*\bsigno de (pregunta|interrogaci[oó]n)\b\s*/gi, '? '],
    [/\s*\b(abre|abrir) comillas\b\s*/gi, ' «'], [/\s*\b(cierra|cerrar) comillas\b\s*/gi, '» '],
    [/\s*\bpunto seguido\b\s*/gi, '. '], [/\s*\bpunto final\b\s*/gi, '.'],
    [/\s+\bcoma\b\s*/gi, ', '], [/\s+\bpunto\b(?=\s|$)\s*/gi, '. '],
  ];
  const JURIDICO = [
    [/\bnorma\s*go\b/gi, 'NormaGo'], [/\bflex\s*go\b/gi, 'FlexGo'],
    [/\bdecreto legislativo\b/gi, 'Decreto Legislativo'], [/\bdecreto supremo\b/gi, 'Decreto Supremo'], [/\bdecreto de urgencia\b/gi, 'Decreto de Urgencia'],
    [/\bc[oó]digo (civil|penal|procesal civil|procesal penal|procesal constitucional|tributario|de protecci[oó]n y defensa del consumidor)\b/gi, (_m, x) => 'Código ' + x.toLowerCase().replace(/[a-záéíóúñ]+/g, (w) => (['de', 'y', 'del'].includes(w) ? w : w[0].toUpperCase() + w.slice(1)))],
    [/\bconstituci[oó]n pol[ií]tica\b/gi, 'Constitución Política'], [/\btribunal constitucional\b/gi, 'Tribunal Constitucional'],
    [/\bcorte suprema\b/gi, 'Corte Suprema'], [/\bpoder judicial\b/gi, 'Poder Judicial'], [/\btribunal fiscal\b/gi, 'Tribunal Fiscal'],
    [/\bel peruano\b/gi, 'El Peruano'], [/\bacuerdo plenario\b/gi, 'Acuerdo Plenario'],
    [/\b(sunat|sunafil|sunarp|servir|spij)\b/gi, (m) => m.toUpperCase()], [/\bindecopi\b/gi, 'Indecopi'], [/\bmin(isterio )?jus\b/gi, 'MINJUSDH'],
    [/\bart[ií]culo (\d+)/gi, 'artículo $1'], [/\bcasaci[oó]n (n[uú]mero )?(\d+)/gi, 'Casación $2'], [/\bley (n[uú]mero )?(\d{4,5})\b/gi, 'Ley $2'],
    [/\bexpediente (n[uú]mero )?/gi, 'Exp. '],
  ];
  const CLAVE = 'normago-voz-aprende';
  const aprendido = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}'); } catch { return {}; } };
  const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function pulir(t, final) {
    let x = ' ' + t + ' ';
    if (final) for (const [re, r] of SIGNOS) x = x.replace(re, r);
    for (const [re, r] of JURIDICO) x = x.replace(re, r);
    for (const [dicho, d] of Object.entries(aprendido())) if (d.n >= 2) x = x.replace(new RegExp(`(^|[\\s¿¡,.;:«])${escRe(dicho)}(?=$|[\\s?!,.;:»])`, 'gi'), `$1${d.a}`);
    x = x.replace(/[ \t]+/g, ' ').replace(/ ([,.;:?!»])/g, '$1').replace(/\?\s*\./g, '?').replace(/« /g, '«').replace(/\n /g, '\n').trim();
    // Por oración: abre la pregunta en la palabra interrogativa tras una coma («…despedido, ¿qué hago?») o al inicio,
    // y pone mayúscula solo al inicio de cada oración.
    const INTERROGA = /(,\s*)((?:por )?qu[eé]|c[oó]mo|cu[aá]l(?:es)?|cu[aá]ndo|d[oó]nde|qui[eé]n(?:es)?|cu[aá]nt[oa]s?|es posible|se puede|puedo|procede)(?![a-záéíóúñ])/gi;
    return x.split(/(?<=[.!?\n])[ \t]*/).map((o) => {
      if (o.endsWith('?') && !o.includes('¿')) {
        let ult = -1, m; INTERROGA.lastIndex = 0;
        while ((m = INTERROGA.exec(o))) ult = m.index + m[1].length;
        o = ult > 0 ? o.slice(0, ult) + '¿' + o.slice(ult) : '¿' + o;
      }
      return o.replace(/^([¿¡«]?)([a-záéíóúñ])/, (_m, a, b) => a + b.toUpperCase());
    }).join(' ').replace(/\n /g, '\n');
  }

  // Aprende comparando lo dictado con lo enviado (cambios cortos de 1 a 3 palabras). Nunca nombres, números ni etiquetas.
  function aprender(dicho, enviado) {
    const lim = (s) => s.toLowerCase().replace(/[¿¡?!,.;:()"«»]/g, ' ').split(/\s+/).filter(Boolean);
    const a = lim(dicho), b = lim(enviado);
    if (!a.length || !b.length || a.length > 120 || b.length > 160) return;
    const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const cambios = []; let i = 0, j = 0, da = [], db = [];
    const cerrar = () => { if (da.length && db.length && da.length <= 3 && db.length <= 3) cambios.push([da.join(' '), db.join(' ')]); da = []; db = []; };
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { cerrar(); i++; j++; }
      else if (j < b.length && (i >= a.length || L[i][j + 1] >= L[i + 1][j])) db.push(b[j++]);
      else da.push(a[i++]);
    }
    cerrar();
    if (!cambios.length || cambios.length > 4) return;   // si cambió mucho, fue otra idea, no una corrección de voz
    const m = aprendido();
    for (const [dichoX, correcto] of cambios) {
      const original = enviado.match(new RegExp(correcto.split(' ').map(escRe).join('\\s+'), 'i'))?.[0] || correcto;
      // Protección del secreto profesional: no aprender nombres propios, números ni etiquetas
      if (/[\[\]\d@]/.test(original + dichoX) || /(^|\s)[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(original)) continue;
      const prev = m[dichoX];
      m[dichoX] = { a: original, n: prev && prev.a.toLowerCase() === original.toLowerCase() ? prev.n + 1 : 1 };
      if (m[dichoX].n === 2) decir(`🎙️ Aprendí: cuando dices «${dichoX}», escribo «${original}». Solo en este equipo.`);
    }
    const claves = Object.keys(m); if (claves.length > 150) claves.slice(0, claves.length - 150).forEach((k) => delete m[k]);
    try { localStorage.setItem(CLAVE, JSON.stringify(m)); } catch { /* sin almacenamiento */ }
  }

  if (!Reconocer) boton.title = 'Tu navegador no permite dictar. Prueba con Chrome, Edge o Safari, o con el micrófono del teclado de tu celular.';
  let dictado = null, activo = false, ultimoDictado = '';
  const marcar = (si) => { boton.classList.toggle('grabando', si); boton.setAttribute('aria-pressed', String(si)); boton.setAttribute('aria-label', si ? 'Detener el dictado' : 'Dictar por voz'); };

  boton.addEventListener('click', () => {
    if (!Reconocer) return decir('Tu navegador no permite dictar por voz. Prueba con Chrome, Edge o Safari, o usa el micrófono del teclado de tu celular.');
    if (dictado) { activo = false; dictado.stop(); return; }
    const base = caja.value ? caja.value.trimEnd() + ' ' : '';
    let finales = '', silencio = null;
    const pintar = (parcial) => { caja.value = base + pulir(finales + ' ' + parcial, !parcial); caja.dispatchEvent(new Event('input', { bubbles: true })); };
    const esperar = () => { clearTimeout(silencio); silencio = setTimeout(() => { activo = false; dictado?.stop(); }, 3200); };
    const empezar = () => {
      dictado = new Reconocer(); dictado.lang = 'es-PE'; dictado.interimResults = true; dictado.continuous = true; dictado.maxAlternatives = 1;
      dictado.onresult = (ev) => {
        let parcial = '';
        for (let k = ev.resultIndex ?? 0; k < ev.results.length; k++) { const r = ev.results[k]; if (r.isFinal) finales += ' ' + r[0].transcript; else parcial += r[0].transcript; }
        pintar(parcial); esperar();
      };
      dictado.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { activo = false; decir('Activa el permiso del micrófono para dictar (en el candado de la barra de direcciones).'); }
        else if (ev.error === 'network') { activo = false; decir('El dictado necesita internet. Lo que alcanzaste a decir quedó en la caja: revísalo antes de enviar.'); }
      };
      dictado.onend = () => {
        if (activo) { try { empezar(); return; } catch { /* sigue abajo */ } }   // algunos navegadores cortan solos: seguimos escuchando
        clearTimeout(silencio); dictado = null; marcar(false);
        pintar(''); ultimoDictado = caja.value;
        decir(finales.trim() ? 'Revisa el texto dictado y pulsa enviar.' : 'No te escuché. Toca el micrófono y habla cerca del equipo.');
        caja.focus();
      };
      dictado.start();
    };
    try {
      activo = true; marcar(true); empezar(); esperar();
      decir('Te escucho… habla con calma. Puedes decir «coma», «punto» o «signo de pregunta». Toca el micrófono para terminar.');
    } catch { activo = false; dictado = null; marcar(false); decir('No pude iniciar el dictado. Inténtalo otra vez.'); }
  });

  // Al enviar: se detiene el dictado y se aprende de las correcciones (antes de que el escudo cambie el texto)
  document.getElementById('formulario')?.addEventListener('submit', () => {
    if (dictado) { activo = false; dictado.stop(); }
    const t = caja.value.trim();
    if (ultimoDictado && t && t !== ultimoDictado.trim()) { try { aprender(ultimoDictado, t); } catch { /* nada */ } }
    ultimoDictado = '';
  }, true);
})();
