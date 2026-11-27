// NORMAGO by FlexGo Group · cuentas (fase C1) · v1
// Habla directo con Supabase Auth (sin librerías de terceros). La sesión se guarda solo en este navegador («normago-sesion»).
// Nunca se guarda ni se muestra la contraseña; solo viaja a Supabase por HTTPS.
(() => {
  const CFG = window.LEGAL_CONFIG || {};
  if (!CFG.SUPABASE_URL || !CFG.SUPABASE_KEY || !CFG.CUENTAS) return; // apagadas: el botón «Iniciar sesión» sigue oculto
  const $ = (id) => document.getElementById(id);
  const CLAVE = 'normago-sesion';
  // Los enlaces de los correos (confirmar cuenta y nueva contraseña) vuelven al chat, donde se completa el paso
  const SITIO = new URL('chat.html', location.href).href;
  const PERFILES = { estudiante: 'Estudiante de derecho', abogado: 'Abogado o abogada', docente: 'Docente o investigador', empresa: 'Empresa (RR. HH., cumplimiento o gestión)', otro: 'Otro' };

  let sesion = null;
  try { sesion = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { sesion = null; }
  const guardar = (s) => { sesion = s; try { s ? localStorage.setItem(CLAVE, JSON.stringify(s)) : localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };

  async function auth(ruta, cuerpo, token, metodo = 'POST') {
    const r = await fetch(`${CFG.SUPABASE_URL}/auth/v1/${ruta}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.msg || d.error_description || d.message || 'error'), { codigo: d.error_code || d.code, estado: r.status });
    return d;
  }
  const deRespuesta = (d) => ({ access_token: d.access_token, refresh_token: d.refresh_token, expira: Math.floor(Date.now() / 1000) + Number(d.expires_in || 3600), id: d.user?.id, email: d.user?.email });

  // Token vigente (se renueva solo un minuto antes de vencer). Lo usa el chat.
  async function token() {
    if (!sesion) return null;
    if (sesion.expira - 60 > Date.now() / 1000) return sesion.access_token;
    try { guardar(deRespuesta(await auth('token?grant_type=refresh_token', { refresh_token: sesion.refresh_token }))); return sesion.access_token; }
    catch { guardar(null); pintar(); return null; }
  }
  window.NormaGoCuenta = { token };

  async function cargarPerfil() {
    const t = await token(); if (!t) return null;
    const h = { apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}` };
    const base = `${CFG.SUPABASE_URL}/rest/v1/perfiles?id=eq.${encodeURIComponent(sesion.id)}&select=nombre,perfil,plan,acepta_comunicaciones`;
    let r = await fetch(`${base},acepta_mejora`, { headers: h });
    if (!r.ok) r = await fetch(base, { headers: h });   // antes de 8-consultas-guardadas.sql la columna no existe
    const filas = await r.json().catch(() => []);
    return Array.isArray(filas) ? filas[0] || null : null;
  }
  let perfil = null;

  // ---------- Mensajes de error en español ----------
  function traducir(e) {
    const m = String(e.message || '').toLowerCase(), c = e.codigo || '';
    if (c === 'invalid_credentials' || m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
    if (c === 'email_not_confirmed' || m.includes('not confirmed')) return 'Primero confirma tu correo: revisa tu bandeja (y la carpeta de spam).';
    if (c === 'user_already_exists' || m.includes('already registered')) return 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.';
    if (c === 'weak_password' || m.includes('password')) return 'La contraseña es muy débil o fue filtrada antes. Usa 12+ caracteres con mayúsculas, números y símbolos.';
    if (c.includes('rate_limit') || e.estado === 429) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    return 'No pude completar la acción. Inténtalo nuevamente.';
  }

  // ---------- Contraseñas: ojito y barra de fuerza (regla de FlexGo) ----------
  function fuerzaClave(c) {
    let p = 0;
    if (c.length >= 8) p++; if (c.length >= 12) p++;
    if (/[a-z]/.test(c) && /[A-Z]/.test(c)) p++;
    if (/\d/.test(c)) p++;
    if (/[^A-Za-z0-9]/.test(c)) p++;
    if (c.length < 8) p = Math.min(p, 1);
    return Math.min(4, p);
  }
  const NIVELES = [['Muy débil', '#d63a52'], ['Débil', '#e4762e'], ['Media', '#c99a12'], ['Fuerte', '#2f9e55'], ['Muy fuerte', '#14805a']];
  document.querySelectorAll('.ojo').forEach((b) => b.addEventListener('click', () => {
    const inp = b.parentElement.querySelector('input'), ver = inp.type === 'password';
    inp.type = ver ? 'text' : 'password';
    b.textContent = ver ? 'Ocultar' : 'Ver';
    b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
    b.setAttribute('aria-pressed', String(ver));
  }));
  document.querySelectorAll('.fuerza').forEach((f) => {
    const inp = $(f.dataset.para);
    inp.addEventListener('input', () => {
      const v = inp.value, n = fuerzaClave(v), [t, col] = NIVELES[n];
      f.querySelector('i').style.width = v ? ((n + 1) / 5) * 100 + '%' : '0';
      f.querySelector('i').style.background = col;
      f.querySelector('small').textContent = v ? `Seguridad: ${t}${n < 3 ? ' · usa 12+ caracteres, mayúsculas, números y símbolos' : ''}` : '';
    });
  });

  // ---------- Ventana de cuenta ----------
  const dlg = $('dlg-cuenta');
  function vista(nombre) {
    dlg.querySelectorAll('[data-vista]').forEach((v) => v.classList.toggle('oculto', v.dataset.vista !== nombre));
    dlg.querySelectorAll('.aviso-form').forEach((a) => { a.textContent = ''; a.className = 'aviso-form'; });
    const primero = dlg.querySelector(`[data-vista="${nombre}"] input, [data-vista="${nombre}"] select`);
    if (primero) setTimeout(() => primero.focus(), 30);
  }
  const avisar = (form, txt, ok = false) => { const a = form.querySelector('.aviso-form'); a.textContent = txt; a.className = 'aviso-form' + (ok ? ' ok' : ' error'); };
  function abrir(nombre) { vista(nombre); if (!dlg.open) dlg.showModal(); }
  dlg.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => vista(b.dataset.ir)));
  dlg.querySelector('.cerrar').addEventListener('click', () => dlg.close());

  function pintar() {
    const dentro = Boolean(sesion);
    $('btn-entrar').classList.toggle('oculto', dentro);
    $('btn-cuenta').classList.toggle('oculto', !dentro);
    if (dentro) $('btn-cuenta').textContent = perfil?.nombre ? `Hola, ${perfil.nombre.split(' ')[0]}` : 'Mi cuenta';
    // Aviso para el resto de la página (saludo del estado vacío)
    document.dispatchEvent(new CustomEvent('normago-cuenta', { detail: { dentro, nombre: perfil?.nombre ? perfil.nombre.split(' ')[0] : '' } }));
  }
  $('btn-entrar').addEventListener('click', () => abrir('entrar'));
  $('btn-cuenta').addEventListener('click', () => {
    if (perfil) { $('cta-perfil').value = perfil.perfil; $('cta-comunica').checked = !!perfil.acepta_comunicaciones; $('cta-correo').textContent = sesion.email || ''; $('cta-plan').textContent = perfil.plan === 'free' ? 'Free (beta: 5 consultas al día)' : perfil.plan; }
    if (perfil?.acepta_mejora === false) { abrir('condiciones'); return; }
    abrir('cuenta'); contarConsultas();
  });

  const ocupado = (form, si) => form.querySelectorAll('button, input, select').forEach((e) => { e.disabled = si; });

  // Crear cuenta
  $('form-registro').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    const nombre = $('reg-nombre').value.trim(), email = $('reg-correo').value.trim(), clave = $('reg-clave').value;
    if (!$('reg-datos').checked) return avisar(f, 'Para crear tu cuenta debes aceptar la Política de privacidad.');
    if (!$('reg-mejora').checked) return avisar(f, 'Para crear tu cuenta gratis debes aceptar que guardemos tus consultas, sin datos personales, para mejorar NormaGo.');
    if (fuerzaClave(clave) < 3) return avisar(f, 'Usa una contraseña más segura: 12+ caracteres, con mayúsculas, números y símbolos.');
    ocupado(f, true);
    try {
      await auth(`signup?redirect_to=${encodeURIComponent(SITIO)}`, { email, password: clave, data: { nombre, perfil: $('reg-perfil').value, acepta_datos: true, acepta_mejora: true, acepta_comunicaciones: $('reg-comunica').checked } });
      f.reset(); f.querySelector('.fuerza small').textContent = ''; f.querySelector('.fuerza i').style.width = '0';
      avisar(f, 'Listo. Te enviamos un correo para confirmar tu cuenta. Ábrelo y vuelve aquí para iniciar sesión.', true);
    } catch (err) { avisar(f, traducir(err)); } finally { ocupado(f, false); }
  });

  // Iniciar sesión
  $('form-entrar').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    ocupado(f, true);
    try {
      guardar(deRespuesta(await auth('token?grant_type=password', { email: $('ent-correo').value.trim(), password: $('ent-clave').value })));
      perfil = await cargarPerfil(); f.reset(); pintar();
      if (perfil?.acepta_mejora === false) abrir('condiciones');
      else if (quiere()) { quiere(false); abrirResena(); } else dlg.close();
    } catch (err) { avisar(f, traducir(err)); } finally { ocupado(f, false); }
  });

  // Recuperar contraseña
  $('form-olvido').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    ocupado(f, true);
    try { await auth(`recover?redirect_to=${encodeURIComponent(SITIO)}`, { email: $('olv-correo').value.trim() }); }
    catch (err) { if (err.estado === 429) { avisar(f, traducir(err)); ocupado(f, false); return; } }
    // Mismo mensaje exista o no la cuenta (no revela qué correos están registrados)
    avisar(f, 'Si ese correo tiene una cuenta, te llegará un enlace para crear una contraseña nueva.', true); ocupado(f, false);
  });

  // Nueva contraseña (al volver desde el enlace del correo)
  $('form-nueva').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget, clave = $('nue-clave').value;
    if (fuerzaClave(clave) < 3) return avisar(f, 'Usa una contraseña más segura: 12+ caracteres, con mayúsculas, números y símbolos.');
    ocupado(f, true);
    try { await auth('user', { password: clave }, await token(), 'PUT'); f.reset(); avisar(f, 'Contraseña actualizada. Ya puedes usar NormaGo.', true); pintar(); setTimeout(() => dlg.close(), 1800); }
    catch (err) { avisar(f, traducir(err)); } finally { ocupado(f, false); }
  });

  // Mi cuenta: perfil y comunicaciones
  $('form-cuenta').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    ocupado(f, true);
    try {
      const t = await token(); if (!t) throw new Error('sesion');
      const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/perfiles?id=eq.${encodeURIComponent(sesion.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}`, Prefer: 'return=minimal' },
        body: JSON.stringify({ perfil: $('cta-perfil').value, acepta_comunicaciones: $('cta-comunica').checked }),
      });
      if (!r.ok) throw new Error('guardar');
      perfil = await cargarPerfil(); avisar(f, 'Guardado.', true);
    } catch { avisar(f, 'No pude guardar. Inténtalo nuevamente.'); } finally { ocupado(f, false); }
  });

  $('btn-salir').addEventListener('click', async () => {
    try { const t = await token(); if (t) await auth('logout', null, t); } catch { /* igual se cierra aquí */ }
    guardar(null); perfil = null; pintar(); dlg.close();
  });

  // Borrar la cuenta (derecho de cancelación): pide escribir BORRAR
  $('form-borrar').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    if ($('bor-confirma').value.trim().toUpperCase() !== 'BORRAR') return avisar(f, 'Escribe BORRAR para confirmar.');
    ocupado(f, true);
    try {
      const t = await token(); if (!t) throw new Error('sesion');
      const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/legal-chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}` }, body: JSON.stringify({ accion: 'borrar_cuenta' }) });
      if (!r.ok) throw new Error('borrar');
      guardar(null); perfil = null; pintar(); f.reset(); avisar(f, 'Tu cuenta y tus datos fueron borrados.', true);
      setTimeout(() => dlg.close(), 1800);
    } catch { avisar(f, 'No pude borrar tu cuenta. Escríbenos a contacto@flexgogroup.com.'); } finally { ocupado(f, false); }
  });

  // ---------- Vuelta desde el correo (confirmación o recuperación) ----------
  async function revisarEnlace() {
    if (!location.hash.includes('access_token') && !location.hash.includes('error')) return;
    const p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    if (p.get('error')) { abrir('entrar'); avisar($('form-entrar'), 'El enlace venció o ya se usó. Pide uno nuevo.'); return; }
    let u = {};
    try { u = await auth('user', null, p.get('access_token'), 'GET'); } catch { /* token inválido */ }
    if (!u.id) return;
    guardar({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expira: Number(p.get('expires_at')) || Math.floor(Date.now() / 1000) + Number(p.get('expires_in') || 3600), id: u.id, email: u.email });
    perfil = await cargarPerfil(); pintar();
    if (p.get('type') === 'recovery') abrir('nueva');
    else if (quiere()) { quiere(false); abrirResena(); }
    else { abrir('bienvenida'); }
  }

  // ---------- Reseña pública (una por cuenta; la aprueba el equipo antes de mostrarse) ----------
  const ESTADOS = { pendiente: 'Tu reseña está en revisión. La publicaremos cuando la aprobemos.', aprobada: 'Tu reseña está publicada. ¡Gracias!', rechazada: 'Tu reseña no se publicó porque tenía insultos o datos personales. Puedes corregirla y enviarla de nuevo.' };
  async function abrirResena() {
    if (!sesion) return abrir('entrar');
    const f = $('form-resena');
    abrir('resena');
    $('res-estado').textContent = ''; $('res-borrar-caja').classList.add('oculto');
    try {
      const t = await token();
      const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/normago_resenas?select=estrellas,texto,nombre_publico,estado&usuario=eq.${encodeURIComponent(sesion.id)}`, { headers: { apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}` } });
      const [mia] = r.ok ? await r.json() : [];
      if (mia) {
        f.querySelector(`input[name="res-e"][value="${mia.estrellas}"]`).checked = true;
        $('res-texto').value = mia.texto; $('res-cuenta').textContent = `${mia.texto.length}/400`;
        $('res-nombre').value = mia.nombre_publico === 'Usuario de NormaGo' ? 'anonimo' : 'corto';
        $('res-estado').textContent = ESTADOS[mia.estado] || '';
        $('res-borrar-caja').classList.remove('oculto');
      }
    } catch { /* sin reseña previa */ }
  }
  $('btn-resena').addEventListener('click', abrirResena);
  // «Dejar mi reseña» desde la portada o la barra lateral: si no hay sesión, primero ingresa o crea su cuenta con su correo
  // y, al volver (también desde el correo de confirmación), se abre el formulario solo.
  const QUIERE = 'normago-quiere-resena';
  const quiere = (v) => { try { v === undefined ? null : v ? localStorage.setItem(QUIERE, '1') : localStorage.removeItem(QUIERE); return localStorage.getItem(QUIERE) === '1'; } catch { return false; } };
  function quiereResena() {
    if (sesion) { quiere(false); abrirResena(); return; }
    quiere(true); abrir('entrar'); $('nota-resena').classList.remove('oculto');
  }
  $('lat-resena').addEventListener('click', quiereResena);
  $('res-texto').addEventListener('input', (e) => { $('res-cuenta').textContent = `${e.target.value.length}/400`; });
  $('form-resena').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget;
    const estrellas = Number(f.querySelector('input[name="res-e"]:checked')?.value || 0);
    let texto = $('res-texto').value.trim();
    if (!estrellas) return avisar(f, 'Elige de 1 a 5 estrellas.');
    if (texto.length < 10) return avisar(f, 'Escribe al menos 10 caracteres.');
    if (!$('res-permiso').checked) return avisar(f, 'Marca la casilla para permitir que publiquemos tu reseña.');
    const r0 = window.NormaGoEscudo ? window.NormaGoEscudo.tapar(texto) : { texto, tipos: [] };
    if (r0.tipos.length) { $('res-texto').value = r0.texto; return avisar(f, 'Cambiamos datos personales por etiquetas. Revisa el texto y vuelve a enviarlo.'); }
    ocupado(f, true);
    try {
      const t = await token(); if (!t) throw new Error('sesion');
      const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/legal-chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}` }, body: JSON.stringify({ accion: 'resena', estrellas, texto, nombre: $('res-nombre').value, permiso: true }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return avisar(f, d.mensaje || 'No pude guardar tu reseña. Inténtalo nuevamente.');
      try { localStorage.setItem('normago-resena-hecha', '1'); } catch { /* sin almacenamiento */ }
      $('res-estado').textContent = ESTADOS.pendiente; $('res-borrar-caja').classList.remove('oculto');
      avisar(f, '¡Gracias! Recibimos tu reseña. La publicaremos después de revisarla.', true);
    } catch { avisar(f, 'No pude guardar tu reseña. Inténtalo nuevamente.'); } finally { ocupado(f, false); }
  });
  $('res-borrar').addEventListener('click', async () => {
    const f = $('form-resena');
    try {
      const t = await token(); if (!t) throw new Error('sesion');
      const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/normago_borrar_resena`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}` }, body: '{}' });
      if (!r.ok) throw new Error('borrar');
      f.reset(); $('res-cuenta').textContent = '0/400'; $('res-estado').textContent = ''; $('res-borrar-caja').classList.add('oculto');
      try { localStorage.removeItem('normago-resena-hecha'); } catch { /* sin almacenamiento */ }
      avisar(f, 'Tu reseña fue borrada.', true);
    } catch { avisar(f, 'No pude borrar tu reseña. Inténtalo nuevamente.'); }
  });
  window.NormaGoCuenta.resena = abrirResena;

  // ---------- Consultas guardadas (cuenta gratis) ----------
  async function rpc(nombre) {
    const t = await token(); if (!t) throw new Error('sesion');
    const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/${nombre}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}` }, body: '{}' });
    if (!r.ok) throw new Error(nombre);
    return r.json();
  }
  async function contarConsultas() {
    try { $('cta-consultas').textContent = String(await rpc('normago_mis_consultas_total')); $('cta-consultas-caja').classList.remove('oculto'); }
    catch { $('cta-consultas-caja').classList.add('oculto'); }
  }
  $('btn-borrar-consultas').addEventListener('click', async () => {
    if (!confirm('¿Borrar todas tus consultas guardadas? No se puede deshacer.')) return;
    try { await rpc('normago_borrar_mis_consultas'); $('cta-consultas').textContent = '0'; } catch { alert('No pude borrarlas. Inténtalo nuevamente o escríbenos a contacto@flexgogroup.com.'); }
  });
  // Cuentas creadas antes del cambio: aceptan las condiciones nuevas una vez
  $('btn-acepto-mejora').addEventListener('click', async (e) => {
    const vistaC = e.currentTarget.closest('[data-vista]');
    try {
      const t = await token(); if (!t) throw new Error('sesion');
      const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/perfiles?id=eq.${encodeURIComponent(sesion.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${t}`, Prefer: 'return=minimal' }, body: JSON.stringify({ acepta_mejora: true }) });
      if (!r.ok) throw new Error('mejora');
      perfil.acepta_mejora = true; dlg.close();
    } catch { const a = vistaC.querySelector('.aviso-form'); a.textContent = 'No pude guardar tu respuesta. Inténtalo nuevamente.'; a.className = 'aviso-form error'; }
  });
  $('btn-no-acepto').addEventListener('click', () => $('btn-salir').click());
  window.NormaGoCuenta.dentro = () => Boolean(sesion);

  dlg.addEventListener('close', () => $('nota-resena').classList.add('oculto'));
  (async () => {
    if (sesion) perfil = await cargarPerfil(); pintar(); await revisarEnlace();
    if (sesion && perfil?.acepta_mejora === false && !dlg.open) abrir('condiciones');
    // Enlace directo «chat.html?resena=1» (botón de la portada)
    const q = new URLSearchParams(location.search);
    if (q.get('resena') === '1') { history.replaceState(null, '', location.pathname); quiereResena(); }
  })();
  // Exponer el texto de perfiles para el formulario (una sola fuente)
  ['reg-perfil', 'cta-perfil'].forEach((id) => { $(id).innerHTML = Object.entries(PERFILES).map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); });
})();
