// NormaGo · reseñas reales en la portada (27-nov-2026).
// Lee solo reseñas APROBADAS por el equipo (función pública normago_resenas_publicas). Nada inventado:
// si no hay ninguna o no se puede leer, se queda el mensaje «Sé de los primeros en dejar tu reseña».
(async () => {
  const CFG = window.LEGAL_CONFIG || {};
  const lista = document.getElementById('op-lista'), vacio = document.getElementById('op-vacio'), resumen = document.getElementById('op-resumen');
  if (!lista || !CFG.SUPABASE_URL) return;
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  try {
    const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/normago_resenas_publicas`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY }, body: '{}' });
    if (!r.ok) return;
    const d = await r.json();
    if (!d || !Number(d.total) || !Array.isArray(d.resenas) || !d.resenas.length) return;
    const fecha = (f) => { try { return new Date(`${f}T12:00:00`).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }); } catch { return ''; } };
    lista.innerHTML = d.resenas.slice(0, 9).map((x) => {
      const e = Math.max(1, Math.min(5, Number(x.estrellas) || 0));
      return `<article class="ng-card ng-opinion"><div class="ng-est" aria-label="${e} de 5 estrellas">${'★'.repeat(e)}<span>${'★'.repeat(5 - e)}</span></div><p>«${esc(x.texto)}»</p><footer>${esc(x.nombre)} · ${esc(fecha(x.fecha))}</footer></article>`;
    }).join('');
    // El promedio se muestra solo desde 3 reseñas (regla común de FlexGo para todas las webs)
    if (Number(d.total) >= 3 && d.promedio != null)
      resumen.textContent = `${String(d.promedio).replace('.', ',')} de 5 estrellas en ${d.total} reseñas reales de personas con cuenta, revisadas antes de publicarse.`;
    lista.hidden = false; vacio.hidden = true;
  } catch { /* se queda «Sé de los primeros» */ }
})();
