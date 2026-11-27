// NORMAGO by FlexGo Group · app beta v4 (cuentas C1) (manual maestro v1.0; la asistente es Norma)
(() => {
  const CFG = window.LEGAL_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  // Aviso informativo de cookies (una sola vez; solo guarda que se vio)
  const AVISO = 'flexgo-aviso-cookies';
  let visto = false;
  try { visto = localStorage.getItem(AVISO) === 'v2'; } catch { /* navegador sin almacenamiento */ }
  if (!visto) {
    $('aviso-cookies').classList.remove('oculto');
    $('cookies-ok').addEventListener('click', () => {
      try { localStorage.setItem(AVISO, 'v2'); } catch { /* sin almacenamiento: solo se oculta */ }
      $('aviso-cookies').classList.add('oculto');
    });
  }

  // «Fuentes jurídicas»: muestra la lista de fuentes oficiales donde busca Norma
  $('ver-fuentes').addEventListener('click', () => {
    const lista = $('lista-fuentes'), abierta = lista.classList.toggle('oculto') === false;
    $('ver-fuentes').setAttribute('aria-expanded', String(abierta));
  });

  const listo = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_KEY);
  // Sin servidor configurado: se avisa en la página (el HTML ya trae el estado conectado)
  if (!listo) {
    $('lema').textContent = 'Tu inteligencia artificial especializada en derecho. Muy pronto podrás consultar a Norma.';
    if ($('etiqueta-consultas')) $('etiqueta-consultas').textContent = 'Muy pronto';
    const p = document.createElement('div');
    p.className = 'pronto';
    p.innerHTML = '<b>Muy pronto</b>Estamos conectando a Norma con las fuentes oficiales. Vuelve en unos días.';
    $('zona-chat').replaceWith(p);
    return;
  }

  const historial = []; // solo en esta pestaña; no se guarda en ningún lado
  const mensajes = $('mensajes'), caja = $('pregunta'), boton = $('enviar');

  const esc = (t) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Markdown mínimo y seguro (primero se escapa todo el HTML)
  function md(t) {
    const lineas = esc(t).split('\n');
    let html = '', lista = null;
    const cerrar = () => { if (lista) { html += `</${lista}>`; lista = null; } };
    const enLinea = (s) => s
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>')
      .replace(/ \[(\d+)\]/g, ' <a class="marca-cita" href="#f-$1">[$1]</a>');
    for (const l of lineas) {
      const ul = l.match(/^\s*[-•*]\s+(.*)/), ol = l.match(/^\s*\d+[.)]\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/);
      if (ul || ol) {
        const tipo = ul ? 'ul' : 'ol';
        if (lista !== tipo) { cerrar(); html += `<${tipo}>`; lista = tipo; }
        html += `<li>${enLinea((ul || ol)[1])}</li>`;
      } else if (h) { cerrar(); html += `<h3>${enLinea(h[1])}</h3>`; }
      else if (l.trim()) { cerrar(); html += `<p>${enLinea(l)}</p>`; }
      else cerrar();
    }
    cerrar();
    return html;
  }
  const seguro = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '#'; } catch { return '#'; } };

  // Mensaje de Norma: avatar (isotipo, manual §78) + cuerpo
  const conNorma = (html) => `<img class="avatar" src="img/isotipo-256.png" width="40" height="40" alt=""><div class="cuerpo"><span class="quien">Norma</span>${html}</div>`;

  function agregar(clase, html) {
    const d = document.createElement('div');
    d.className = `msj ${clase}`;
    d.innerHTML = html;
    mensajes.appendChild(d);
    mensajes.scrollTop = mensajes.scrollHeight;
    return d;
  }

  function pintarRespuesta(d, r) {
    let html = (r.avisos || []).map((a) => `<div class="alerta">⚠️ ${esc(a)}</div>`).join('');
    // El aviso ⚠️ va al final de la oración (el texto llega cortado donde empieza o termina una cita)
    // Si el ⚠️ llega justo después de un punto, pertenece a la oración anterior: se queda ahí (marcador temporal).
    const mover = (t) => t.replace(/([.!?:)])\s*⚠️\s*/g, '$1 \u2063 ')
      .replace(/(\s?)⚠️([^.!?\n]*[.!?]?)/g, (m, sp, resto) => resto.trim() ? `${sp}${resto.replace(/^\s+/, sp ? '' : '')} ⚠️` : ' ⚠️')
      .replace(/ \u2063 /g, ' ⚠️ ').replace(/ ⚠️ $/gm, ' ⚠️');
    // Si justo después viene una cita [n], esa oración sí tiene fuente: se quita el ⚠️
    const texto = mover(r.texto || '').replace(/\s*⚠️(\s*\[\d+\])/g, '$1')
      // La línea fija de cierre («no sustituye el asesoramiento profesional») no cita normas: sin ⚠️
      .split('\n').map((l) => /no sustituye el asesoramiento profesional/i.test(l) ? l.replace(/\s*⚠️/g, '') : l).join('\n');
    if (!texto.includes('⚠️')) r.avisos = (r.avisos || []).filter((a) => !a.includes('marcadas con ⚠️'));
    html = (r.avisos || []).map((a) => `<div class="alerta">⚠️ ${esc(a)}</div>`).join('');
    html += md(texto);
    if (r.fuentes?.length) {
      html += `<div class="fuentes"><h4>Fuentes oficiales</h4><ol>` + r.fuentes.map((f) =>
        `<li id="f-${f.n}"><a href="${esc(seguro(f.url))}" target="_blank" rel="noopener noreferrer">${esc(f.titulo)}</a>${f.cita ? `<q>${esc(f.cita)}</q>` : ''}</li>`).join('') + `</ol></div>`;
    } else {
      html += `<p class="sinfuente">No he podido verificar fuentes oficiales para esta respuesta.</p>`;
    }
    if (r.consultadas?.length) {
      html += `<div class="fuentes"><h4>Otras páginas oficiales consultadas</h4><p class="sinfuente">La búsqueda las encontró, pero no respaldan una frase concreta de la respuesta.</p><ul>` + r.consultadas.map((f) =>
        `<li><a href="${esc(seguro(f.url))}" target="_blank" rel="noopener noreferrer">${esc(f.titulo)}</a></li>`).join('') + `</ul></div>`;
    }
    d.innerHTML = conNorma(html);
  }

  async function consultar(texto) {
    boton.disabled = true; caja.value = ''; ajustar();
    agregar('yo', esc(texto).replace(/\n/g, '<br>'));
    const d = agregar('ia', conNorma('<div class="pensando" role="status"><i></i>Identificando información jurídica relevante… puede tardar hasta un minuto.</div>'));
    try {
      const tk = window.NormaGoCuenta ? await window.NormaGoCuenta.token() : null; // con cuenta: cupo y perfil propios
      const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/legal-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, ...(tk ? { Authorization: `Bearer ${tk}` } : {}) },
        body: JSON.stringify({ pregunta: texto, historial: historial.slice(-6) }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) { d.innerHTML = conNorma(`<div class="alerta">${esc(datos.mensaje || 'No pude completar tu consulta. Inténtalo nuevamente.')}</div>`); return; }
      pintarRespuesta(d, datos);
      historial.push({ rol: 'user', contenido: texto }, { rol: 'assistant', contenido: datos.texto || '' });
      if (typeof datos.restantes === 'number') $('restantes').textContent = datos.restantes === 1 ? 'Te queda 1 consulta hoy' : `Te quedan ${datos.restantes} consultas hoy`;
    } catch {
      d.innerHTML = conNorma('<div class="alerta">No pude completar tu consulta. Revisa tu conexión e inténtalo nuevamente.</div>');
    } finally {
      boton.disabled = false; mensajes.scrollTop = mensajes.scrollHeight;
    }
  }

  function ajustar() { caja.style.height = 'auto'; caja.style.height = Math.min(caja.scrollHeight, 180) + 'px'; }
  caja.addEventListener('input', ajustar);
  caja.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('formulario').requestSubmit(); } });
  $('formulario').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = caja.value.trim();
    if (t.length >= 3 && !boton.disabled) consultar(t);
  });
  // Accesos rápidos: escriben el inicio de la consulta para que la persona la complete
  document.querySelectorAll('.accesos button[data-plantilla]').forEach((b) => b.addEventListener('click', () => { caja.value = b.dataset.plantilla; ajustar(); caja.focus(); caja.setSelectionRange(caja.value.length, caja.value.length); }));
})();
