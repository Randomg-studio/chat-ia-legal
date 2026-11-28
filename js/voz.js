// NormaGo · dictar la consulta por voz (28-nov-2026).
// Usa el reconocimiento de voz del propio navegador (español de Perú). El texto queda en la caja para que la persona
// lo revise antes de enviarlo; al enviar pasa por el mismo escudo de datos personales que lo escrito.
(() => {
  const Reconocer = window.SpeechRecognition || window.webkitSpeechRecognition;
  const boton = document.getElementById('b-voz'), caja = document.getElementById('pregunta'), aviso = document.getElementById('aviso-datos');
  if (!boton || !caja) return;
  const decir = (t) => { if (!aviso) return; aviso.textContent = t; aviso.hidden = !t; };
  // Ajustes de vocabulario jurídico frecuentes en el dictado
  const ARREGLOS = [
    [/\bdecreto legislativo\b/gi, 'Decreto Legislativo'], [/\bdecreto supremo\b/gi, 'Decreto Supremo'],
    [/\bc[oó]digo (civil|penal|procesal civil|procesal penal|tributario)\b/gi, (_m, x) => 'Código ' + x.replace(/\b\w/g, (l) => l.toUpperCase())],
    [/\btribunal constitucional\b/gi, 'Tribunal Constitucional'], [/\bcorte suprema\b/gi, 'Corte Suprema'], [/\bpoder judicial\b/gi, 'Poder Judicial'],
    [/\bsunat\b/gi, 'SUNAT'], [/\bsunafil\b/gi, 'SUNAFIL'], [/\bindecopi\b/gi, 'Indecopi'], [/\bsunarp\b/gi, 'SUNARP'], [/\bservir\b(?= |$)/g, 'servir'],
    [/\bart[ií]culo (\d+)/gi, 'artículo $1'], [/\bcasaci[oó]n (\d+)/gi, 'Casación $1'], [/\bley (n[uú]mero )?(\d{4,5})\b/gi, 'Ley $2'],
    [/\s+([,.;:?!])/g, '$1'], [/\s{2,}/g, ' '],
  ];
  const pulir = (t) => { let s = ARREGLOS.reduce((a, [re, r]) => a.replace(re, r), t.trim()); return s.charAt(0).toUpperCase() + s.slice(1); };
  if (!Reconocer) { boton.title = 'Tu navegador no permite dictar. Prueba con Chrome, Edge o el teclado por voz de tu celular.'; }
  let dictado = null, base = '', ultimo = '';
  function parar() { if (dictado) dictado.stop(); }
  boton.addEventListener('click', () => {
    if (!Reconocer) return decir('Tu navegador no permite dictar por voz. Prueba con Chrome o Edge, o usa el micrófono del teclado de tu celular.');
    if (dictado) return parar();
    base = caja.value ? caja.value.trimEnd() + ' ' : ''; ultimo = '';
    dictado = new Reconocer();
    dictado.lang = 'es-PE'; dictado.interimResults = true; dictado.continuous = true; dictado.maxAlternatives = 1;
    dictado.onresult = (ev) => {
      let fin = '', parcial = '';
      for (const r of ev.results) (r.isFinal ? (fin += r[0].transcript + ' ') : (parcial += r[0].transcript));
      ultimo = fin + parcial;
      caja.value = base + ultimo;
      caja.dispatchEvent(new Event('input', { bubbles: true }));
    };
    dictado.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') decir('Activa el permiso del micrófono para dictar (en el candado de la barra de direcciones).');
      else if (ev.error === 'no-speech') decir('No te escuché. Toca el micrófono y habla cerca del celular o la computadora.');
      else if (ev.error === 'network') decir('Se perdió la conexión del dictado. Lo que alcanzaste a decir quedó en la caja: revísalo antes de enviar.');
    };
    dictado.onend = () => {
      dictado = null; boton.classList.remove('grabando'); boton.setAttribute('aria-pressed', 'false'); boton.setAttribute('aria-label', 'Dictar por voz');
      if (ultimo) { caja.value = base + pulir(ultimo); caja.dispatchEvent(new Event('input', { bubbles: true })); decir('Revisa el texto dictado y pulsa enviar.'); }
      caja.focus();
    };
    try {
      dictado.start();
      boton.classList.add('grabando'); boton.setAttribute('aria-pressed', 'true'); boton.setAttribute('aria-label', 'Detener el dictado');
      decir('Te escucho… habla ahora. Toca otra vez el micrófono para terminar.');
    } catch { dictado = null; decir('No pude iniciar el dictado. Inténtalo otra vez.'); }
  });
  // Si se envía mientras dicta, se detiene
  document.getElementById('formulario')?.addEventListener('submit', parar, true);
})();
