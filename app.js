// NORMAGO by FlexGo Group · espacio de trabajo del chat · app v5 (27-nov-2026)
// Conversación + panel de fuentes. En pantalla, la conversación vive solo en esta pestaña (con cuenta, el servidor guarda las consultas; ver privacidad).
(() => {
  const CFG = window.LEGAL_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;

  // ---------- Aviso legal y de cookies de la primera visita ----------
  const AVISO = 'flexgo-aviso-cookies';
  let visto = false;
  try { visto = localStorage.getItem(AVISO) === 'v2'; } catch { /* sin almacenamiento */ }
  if (!visto) {
    $('aviso-cookies').classList.remove('oculto');
    $('cookies-ok').addEventListener('click', () => {
      try { localStorage.setItem(AVISO, 'v2'); } catch { /* solo se oculta */ }
      $('aviso-cookies').classList.add('oculto');
    });
  }

  // ---------- Tema: sigue al sistema; el botón fija claro u oscuro ----------
  const oscuroAhora = () => raiz.dataset.theme ? raiz.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const pintarTema = () => {
    const osc = oscuroAhora();
    $('tema').setAttribute('aria-label', osc ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    document.querySelector('meta[name="theme-color"]').content = osc ? '#101318' : '#F4F7FC';
  };
  $('tema').addEventListener('click', () => {
    const osc = !oscuroAhora();
    raiz.dataset.theme = osc ? 'dark' : 'light';
    try { localStorage.setItem('normago-tema', osc ? 'oscuro' : 'claro'); } catch { /* sin almacenamiento */ }
    pintarTema();
  });
  pintarTema();

  // ---------- Barra lateral (cajón en el celular) ----------
  const lateral = $('lateral'), velo = $('velo');
  const abrirLateral = (si) => {
    lateral.classList.toggle('abierta', si); velo.hidden = !si;
    $('abrir-lateral').setAttribute('aria-expanded', String(si));
    if (si) $('cerrar-lateral').focus();
  };
  $('abrir-lateral').addEventListener('click', () => abrirLateral(true));
  $('cerrar-lateral').addEventListener('click', () => abrirLateral(false));

  // ---------- Panel de fuentes ----------
  const panel = $('panel-fuentes'), pf = $('pf-cuerpo');
  const angosta = () => matchMedia('(max-width:1180px)').matches;
  function abrirPanel(si) {
    panel.hidden = !si;
    $('abrir-fuentes').setAttribute('aria-expanded', String(si));
    if (angosta()) velo.hidden = !si && !lateral.classList.contains('abierta');
  }
  velo.addEventListener('click', () => { abrirLateral(false); abrirPanel(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { abrirLateral(false); if (angosta()) abrirPanel(false); } });
  $('abrir-fuentes').addEventListener('click', () => abrirPanel(panel.hidden));
  $('cerrar-fuentes').addEventListener('click', () => abrirPanel(false));
  const LISTA_OFICIAL = ['El Peruano (diario oficial y normas actualizadas)', 'SPIJ del Minjus (acceso libre)', 'Congreso de la República', 'Tribunal Constitucional', 'Poder Judicial (jurisprudencia sistematizada)', 'Indecopi', 'SUNAT y Tribunal Fiscal (MEF)', 'SUNARP (Tribunal Registral)', 'SUNAFIL', 'SERVIR', 'gob.pe', 'Corte IDH, OEA, ONU (CNUDMI y tratados) y CIADI'];
  $('ver-fuentes-oficiales').addEventListener('click', () => {
    pf.innerHTML = `<p class="pf-seccion">Dónde busca Norma</p><ul class="pf-lista">${LISTA_OFICIAL.map((x) => `<li>${x}</li>`).join('')}</ul><p class="pf-nota">Norma busca solo en estas páginas oficiales. Cada dato que cita trae su enlace; si no encuentra una fuente, te lo dice.</p>`;
    abrirLateral(false); abrirPanel(true);
  });

  const listo = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_KEY);
  if (!listo) {
    $('lema').textContent = 'Muy pronto podrás consultar a Norma.';
    $('formulario').querySelectorAll('textarea,button').forEach((e) => { e.disabled = true; });
    return;
  }

  const historial = []; // solo en esta pestaña
  const lienzo = $('lienzo'), mensajes = $('mensajes'), caja = $('pregunta'), boton = $('enviar');
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const seguro = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '#'; } catch { return '#'; } };
  const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

  // Saludo con el nombre si hay sesión
  document.addEventListener('normago-cuenta', (e) => {
    $('saludo').textContent = e.detail?.nombre ? `Hola, ${e.detail.nombre}. Soy Norma, tu asistente de inteligencia artificial jurídica.` : 'Soy Norma, tu asistente de inteligencia artificial jurídica.';
  });

  // Markdown mínimo y seguro (primero se escapa todo)
  function md(t) {
    const lineas = esc(t).split('\n');
    let html = '', lista = null;
    const cerrar = () => { if (lista) { html += `</${lista}>`; lista = null; } };
    const enLinea = (s) => s
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>')
      .replace(/ ?\[(\d+)\]/g, ' <a class="cita" href="#f-$1" data-n="$1" aria-label="Fuente $1">$1</a>')
      .replace(/ ?⚠️/g, ' <span class="marca-aviso" title="Sin fuente oficial verificada">⚠</span>');
    for (const l of lineas) {
      // «**1. Respuesta directa**» o «## 3. Fundamento» se muestran como título, sin el número
      const hb = l.match(/^\s*\*\*\s*\d+[.)]\s+(.+?)\*\*\s*:?\s*$/);
      const ul = l.match(/^\s*[-•*]\s+(.*)/), ol = hb ? null : l.match(/^\s*\d+[.)]\s+(.*)/), h = hb ? [l, hb[1]] : l.match(/^#{1,4}\s+(.*)/);
      if (ul || ol) {
        const tipo = ul ? 'ul' : 'ol';
        if (lista !== tipo) { cerrar(); html += `<${tipo}>`; lista = tipo; }
        html += `<li>${enLinea((ul || ol)[1])}</li>`;
      } else if (h) { cerrar(); html += `<h3>${enLinea(h[1].replace(/^\d+[.)]\s+/, ''))}</h3>`; } // títulos sin números
      else if (l.trim()) { cerrar(); html += `<p>${enLinea(l)}</p>`; }
      else cerrar();
    }
    cerrar();
    return html;
  }

  // ⚠️: al final de su oración; si sigue una cita, se quita; nunca en la línea fija de cierre
  function limpiarAvisos(t) {
    return t.replace(/([.!?:)])\s*⚠️\s*/g, '$1 ⁣ ')
      .replace(/(\s?)⚠️([^.!?\n]*[.!?]?)/g, (m, sp, resto) => resto.trim() ? `${sp}${resto.replace(/^\s+/, sp ? '' : '')} ⚠️` : ' ⚠️')
      .replace(/ ⁣ /g, ' ⚠️ ').replace(/ ⚠️ $/gm, ' ⚠️')
      .replace(/\s*⚠️(\s*\[\d+\])/g, '$1')
      .split('\n').map((l) => /no sustituye el asesoramiento profesional/i.test(l) ? l.replace(/\s*⚠️/g, '') : l).join('\n');
  }

  const AVATAR = '<img class="avatar" src="img/isotipo-256.png" width="36" height="36" alt="">';
  const cabNorma = '<div class="quien">Norma <small>· Inteligencia artificial jurídica</small></div>';

  function mostrarConversacion() { $('vacio').classList.add('oculto'); mensajes.classList.remove('oculto'); }
  function agregar(clase, html) {
    mostrarConversacion();
    const d = document.createElement('div');
    d.className = `msj ${clase}`; d.innerHTML = html;
    mensajes.appendChild(d);
    lienzo.scrollTop = lienzo.scrollHeight;
    return d;
  }

  function pintarFuentes(r) {
    let html = '';
    if (r.fuentes?.length) {
      html += '<p class="pf-seccion">Citadas en la respuesta</p>' + r.fuentes.map((f) =>
        `<a class="pf-item" id="f-${f.n}" href="${esc(seguro(f.url))}" target="_blank" rel="noopener noreferrer"><span class="pf-dominio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7Z"/><path d="m9 12 2 2 4-4"/></svg>${esc(dominio(f.url))} · oficial</span><span class="pf-titulo"><span class="pf-num">${f.n}</span>${esc(f.titulo)}</span>${f.cita ? `<span class="pf-cita">«${esc(f.cita)}»</span>` : ''}</a>`).join('');
    } else {
      html += '<p class="pf-nota">Esta respuesta no trae fuentes oficiales citadas.</p>';
    }
    if (r.consultadas?.length) {
      html += '<p class="pf-seccion">Otras páginas oficiales consultadas</p><p class="pf-nota">La búsqueda las encontró, pero no respaldan una frase concreta.</p>' + r.consultadas.map((f) =>
        `<a class="pf-item" href="${esc(seguro(f.url))}" target="_blank" rel="noopener noreferrer"><span class="pf-dominio">${esc(dominio(f.url))}</span><span class="pf-titulo">${esc(f.titulo)}</span></a>`).join('');
    }
    pf.innerHTML = html;
    const n = r.fuentes?.length || 0;
    $('contador-fuentes').hidden = !n; $('contador-fuentes').textContent = n;
  }

  function pintarRespuesta(d, r) {
    const texto = limpiarAvisos(r.texto || '');
    const conMarcas = texto.includes('⚠️');
    const avisos = (r.avisos || []).filter((a) => conMarcas || !a.includes('marcadas con ⚠️'));
    let html = `<div class="respuesta">${md(texto)}</div>`;
    if (avisos.length) html += avisos.map((a) => `<p class="nota-aviso"><span aria-hidden="true">⚠</span><span>${esc(a.replace(/⚠️/g, '⚠'))}</span></p>`).join('');
    if (r.fuentes?.length) html += `<div class="fuentes-mini">${r.fuentes.map((f) => `<a class="fuente-chip" href="#f-${f.n}" data-n="${f.n}"><b>${f.n}</b>${esc(dominio(f.url))}</a>`).join('')}</div>`;
    html += `<div class="acciones">
      <button type="button" class="accion" data-copiar="texto"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>Copiar</button>
      <button type="button" class="accion" data-copiar="fuentes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>Copiar con fuentes</button>
      <button type="button" class="accion" disabled title="Muy pronto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/></svg>Exportar <span class="etq">Muy pronto</span></button>
    </div>`;
    if (r.ficha) html += `<div class="valorar" data-ficha="${esc(r.ficha)}">
      <span class="valorar-p">¿Te sirvió?</span>
      <button type="button" class="voto" data-nota="3">Buena</button>
      <button type="button" class="voto" data-nota="2">Regular</button>
      <button type="button" class="voto" data-nota="1">Mala</button>
      <div class="motivos" hidden><span>¿Por qué? (opcional)</span>
        <button type="button" class="voto" data-motivo="fuente_incorrecta">Fuente incorrecta</button>
        <button type="button" class="voto" data-motivo="incompleta">Incompleta</button>
        <button type="button" class="voto" data-motivo="no_entendi">No la entendí</button>
        <button type="button" class="voto" data-motivo="otro">Otro</button>
        <button type="button" class="voto voto-enviar" data-motivo="">Enviar sin motivo</button>
      </div>
    </div>`;
    d.innerHTML = `${AVATAR}<div>${cabNorma}${html}</div>`;
    d.dataset.texto = (r.texto || '').replace(/\s*⚠️/g, '');
    d.dataset.fuentes = JSON.stringify((r.fuentes || []).map((f) => `[${f.n}] ${f.titulo} — ${f.url}`));
    pintarFuentes(r);
    if (r.fuentes?.length && !angosta()) abrirPanel(true);
  }

  // «¿Te sirvió?»: se guarda solo la nota y el motivo (nunca el texto). Un voto por respuesta.
  async function enviarVoto(caja, nota, motivo) {
    caja.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    try {
      const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/legal-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY },
        body: JSON.stringify({ accion: 'valorar', ficha: caja.dataset.ficha, nota, motivo }),
      });
      caja.innerHTML = `<span class="valorar-p">${r.ok || r.status === 409 ? 'Gracias por tu calificación.' : 'No pude guardar tu calificación.'}</span>`;
    } catch { caja.innerHTML = '<span class="valorar-p">No pude guardar tu calificación.</span>'; }
  }
  // Tras 3 respuestas marcadas «Buena» (contadas solo en este navegador), invitación discreta a dejar una reseña.
  // Solo con cuenta, nunca si ya la dejó, y a lo sumo una vez por semana.
  function quizaPedirResena(caja) {
    try {
      const n = Number(localStorage.getItem('normago-buenas') || 0) + 1;
      localStorage.setItem('normago-buenas', String(n));
      const ultima = Number(localStorage.getItem('normago-resena-pedida') || 0);
      if (n < 3 || localStorage.getItem('normago-resena-hecha') || Date.now() - ultima < 7 * 864e5) return;
      if (!window.NormaGoCuenta?.dentro?.()) return;
      localStorage.setItem('normago-resena-pedida', String(Date.now()));
    } catch { return; }
    const p = document.createElement('div');
    p.className = 'pedir-resena';
    p.innerHTML = '<span>¿Nos dejas una reseña? Ayuda a otras personas a conocer NormaGo.</span> <button type="button" class="voto" data-resena="si">Dejar una reseña</button> <button type="button" class="voto" data-resena="no">Ahora no</button>';
    caja.after(p);
  }
  mensajes.addEventListener('click', (e) => {
    const pr = e.target.closest('[data-resena]');
    if (pr) { if (pr.dataset.resena === 'si') window.NormaGoCuenta?.resena?.(); pr.closest('.pedir-resena').remove(); }
  });
  mensajes.addEventListener('click', (e) => {
    const v = e.target.closest('.voto');
    if (!v || v.dataset.resena) return;
    const caja = v.closest('.valorar');
    if (v.dataset.nota) {
      const nota = Number(v.dataset.nota);
      caja.dataset.nota = nota;
      caja.querySelectorAll('[data-nota]').forEach((x) => x.classList.toggle('elegido', x === v));
      if (nota === 3) { enviarVoto(caja, 3, null); quizaPedirResena(caja); }
      else caja.querySelector('.motivos').hidden = false;
    } else if (caja.dataset.nota) enviarVoto(caja, Number(caja.dataset.nota), v.dataset.motivo || null);
  });

  // Clic en una cita o en una ficha: abre el panel y resalta la fuente. Botones de copiar.
  mensajes.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-n]');
    if (c) {
      e.preventDefault();
      abrirPanel(true);
      const item = $(`f-${c.dataset.n}`);
      if (item) { pf.querySelectorAll('.resaltada').forEach((x) => x.classList.remove('resaltada')); item.classList.add('resaltada'); item.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      return;
    }
    const b = e.target.closest('[data-copiar]');
    if (b) {
      const msj = b.closest('.msj');
      let t = msj.dataset.texto || '';
      if (b.dataset.copiar === 'fuentes') { const fs = JSON.parse(msj.dataset.fuentes || '[]'); if (fs.length) t += '\n\nFuentes oficiales:\n' + fs.join('\n'); t += '\n\n— NormaGo by FlexGo Group. Información de apoyo; no sustituye el asesoramiento profesional.'; }
      const antes = b.innerHTML;
      try { await navigator.clipboard.writeText(t); b.textContent = 'Copiado ✓'; } catch { b.textContent = 'No se pudo copiar'; }
      setTimeout(() => { b.innerHTML = antes; }, 1600);
    }
  });

  async function consultar(texto) {
    boton.disabled = true; caja.value = ''; ajustar();
    agregar('yo', esc(texto));
    const d = agregar('ia', `${AVATAR}<div>${cabNorma}<div class="pensando" role="status"><span class="puntos"><i></i><i></i><i></i></span>Identificando información jurídica relevante…</div></div>`);
    try {
      const tk = window.NormaGoCuenta ? await window.NormaGoCuenta.token() : null;
      const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/legal-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, ...(tk ? { Authorization: `Bearer ${tk}` } : {}) },
        body: JSON.stringify({ pregunta: texto, historial: historial.slice(-6) }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) { d.innerHTML = `${AVATAR}<div>${cabNorma}<p class="nota-error">${esc(datos.mensaje || 'No pude completar tu consulta. Inténtalo nuevamente.')}</p></div>`; return; }
      pintarRespuesta(d, datos);
      historial.push({ rol: 'user', contenido: texto }, { rol: 'assistant', contenido: datos.texto || '' });
      if (typeof datos.restantes === 'number') $('restantes').textContent = datos.restantes === 1 ? 'Te queda 1 consulta hoy' : `Te quedan ${datos.restantes} consultas hoy`;
    } catch {
      d.innerHTML = `${AVATAR}<div>${cabNorma}<p class="nota-error">No pude completar tu consulta. Revisa tu conexión e inténtalo nuevamente.</p></div>`;
    } finally {
      boton.disabled = false; caja.focus();
    }
  }

  function ajustar() { caja.style.height = 'auto'; caja.style.height = Math.min(caja.scrollHeight, 240) + 'px'; }
  caja.addEventListener('input', ajustar);
  caja.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('formulario').requestSubmit(); } });
  // Escudo: si la consulta trae datos personales, se tapan y la persona revisa antes de enviar
  const NOMBRES = { '[DNI]': 'DNI', '[RUC]': 'RUC', '[CELULAR]': 'celular', '[CORREO]': 'correo', '[TARJETA]': 'tarjeta', '[CUENTA]': 'cuenta bancaria', '[PLACA]': 'placa', '[DOMICILIO]': 'dirección', '[PERSONA]': 'nombre de una persona' };
  const avisoDatos = $('aviso-datos');
  caja.addEventListener('input', () => { avisoDatos.hidden = true; });
  $('formulario').addEventListener('submit', (e) => {
    e.preventDefault();
    let t = caja.value.trim();
    if (t.length < 3 || boton.disabled) return;
    const r = window.NormaGoEscudo ? window.NormaGoEscudo.tapar(t) : { texto: t, tipos: [] };
    if (r.tipos.length) {
      caja.value = r.texto; ajustar();
      avisoDatos.textContent = `Para proteger la privacidad, cambiamos estos datos por etiquetas: ${r.tipos.map((x) => NOMBRES[x] || x).join(', ')}. Revisa tu consulta y vuelve a enviarla. Puedes usar etiquetas como [CLIENTE_A] o [CONTRAPARTE_A].`;
      avisoDatos.hidden = false; caja.focus();
      return;
    }
    avisoDatos.hidden = true;
    consultar(t);
  });
  document.querySelectorAll('.materia').forEach((b) => b.addEventListener('click', () => { caja.value = b.dataset.consulta; ajustar(); caja.focus(); caja.setSelectionRange(caja.value.length, caja.value.length); }));
  $('nueva-consulta').addEventListener('click', () => {
    historial.length = 0; mensajes.innerHTML = ''; mensajes.classList.add('oculto'); $('vacio').classList.remove('oculto');
    pf.innerHTML = '<p class="pf-vacio">Cuando Norma responda, aquí verás cada fuente oficial con su enlace y el texto citado.</p>';
    $('contador-fuentes').hidden = true; abrirPanel(false); abrirLateral(false); caja.value = ''; ajustar(); caja.focus();
  });
})();
