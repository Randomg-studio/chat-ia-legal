// CHAT IA LEGAL by FlexGo Group · app beta v1
(() => {
  const CFG = window.LEGAL_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  // Aviso informativo de cookies (una sola vez; solo guarda que se vio)
  const AVISO = 'flexgo-aviso-cookies';
  let visto = false;
  try { visto = localStorage.getItem(AVISO) === 'v1'; } catch { /* navegador sin almacenamiento */ }
  if (!visto) {
    $('aviso-cookies').classList.remove('oculto');
    $('cookies-ok').addEventListener('click', () => {
      try { localStorage.setItem(AVISO, 'v1'); } catch { /* sin almacenamiento: solo se oculta */ }
      $('aviso-cookies').classList.add('oculto');
    });
  }

  const listo = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_KEY);
  // Sin servidor configurado: se avisa en la página (el HTML ya trae el estado conectado)
  if (!listo) {
    $('lema').textContent = 'Un chat de IA para abogados. Buscará en páginas oficiales del Estado peruano y te mostrará de dónde sale cada dato, para que lo revises antes de usarlo.';
    $('etiqueta-consultas').textContent = 'Muy pronto';
    const p = document.createElement('div');
    p.className = 'pronto';
    p.innerHTML = '<b>Muy pronto</b>Estamos conectando el chat con las fuentes oficiales. Vuelve en unos días.';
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

  function agregar(clase, html) {
    $('vacio')?.remove();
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
    const mover = (t) => t.replace(/(\s?)⚠️([^.!?\n]*[.!?]?)/g, (m, sp, resto) => resto.trim() ? `${sp}${resto.replace(/^\s+/, sp ? '' : '')} ⚠️` : ' ⚠️');
    // Si justo después viene una cita [n], esa oración sí tiene fuente: se quita el ⚠️
    const texto = mover(r.texto || '').replace(/\s*⚠️(\s*\[\d+\])/g, '$1');
    if (!texto.includes('⚠️')) r.avisos = (r.avisos || []).filter((a) => !a.includes('marcadas con ⚠️'));
    html = (r.avisos || []).map((a) => `<div class="alerta">⚠️ ${esc(a)}</div>`).join('');
    html += md(texto);
    if (r.fuentes?.length) {
      html += `<div class="fuentes"><h4>Fuentes oficiales</h4><ol>` + r.fuentes.map((f) =>
        `<li id="f-${f.n}"><a href="${esc(seguro(f.url))}" target="_blank" rel="noopener noreferrer">${esc(f.titulo)}</a>${f.cita ? `<q>${esc(f.cita)}</q>` : ''}</li>`).join('') + `</ol></div>`;
    } else {
      html += `<p class="sinfuente">Sin fuentes oficiales citadas en esta respuesta.</p>`;
    }
    if (r.consultadas?.length) {
      html += `<div class="fuentes"><h4>Otras páginas oficiales consultadas</h4><p class="sinfuente">La búsqueda las encontró, pero no respaldan una frase concreta de la respuesta.</p><ul>` + r.consultadas.map((f) =>
        `<li><a href="${esc(seguro(f.url))}" target="_blank" rel="noopener noreferrer">${esc(f.titulo)}</a></li>`).join('') + `</ul></div>`;
    }
    d.innerHTML = html;
  }

  async function consultar(texto) {
    boton.disabled = true; caja.value = ''; ajustar();
    agregar('yo', esc(texto).replace(/\n/g, '<br>'));
    const d = agregar('ia', '<div class="pensando"><i></i>Buscando en fuentes oficiales… puede tardar hasta un minuto.</div>');
    try {
      const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/legal-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY },
        body: JSON.stringify({ pregunta: texto, historial: historial.slice(-6) }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) { d.innerHTML = `<div class="alerta">${esc(datos.mensaje || 'No pude responder esta vez. Inténtalo de nuevo.')}</div>`; return; }
      pintarRespuesta(d, datos);
      historial.push({ rol: 'user', contenido: texto }, { rol: 'assistant', contenido: datos.texto || '' });
      if (typeof datos.restantes === 'number') $('restantes').textContent = datos.restantes === 1 ? 'Te queda 1 consulta hoy' : `Te quedan ${datos.restantes} consultas hoy`;
    } catch {
      d.innerHTML = '<div class="alerta">No hay conexión. Revisa tu internet e inténtalo de nuevo.</div>';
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
  document.querySelectorAll('.ejemplos button').forEach((b) => b.addEventListener('click', () => { caja.value = b.textContent; ajustar(); caja.focus(); }));
})();
