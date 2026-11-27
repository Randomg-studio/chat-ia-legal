// Si llega aquí el enlace de un correo de NormaGo (confirmar cuenta o nueva contraseña), se pasa al chat, que lo completa.
if (/access_token=|error_code=|type=recovery/.test(location.hash)) location.replace('chat.html' + location.hash);
// NormaGo · portada: aviso legal y de cookies de la primera visita (misma clave que el chat: solo recuerda que se vio).
(() => {
  const aviso = document.getElementById('aviso-cookies'), ok = document.getElementById('cookies-ok');
  if (!aviso || !ok) return;
  let visto = false;
  try { visto = localStorage.getItem('flexgo-aviso-cookies') === 'v2'; } catch { /* sin almacenamiento */ }
  if (visto) return;
  aviso.classList.remove('oculto');
  ok.addEventListener('click', () => {
    try { localStorage.setItem('flexgo-aviso-cookies', 'v2'); } catch { /* solo se oculta */ }
    aviso.classList.add('oculto');
  });
})();
