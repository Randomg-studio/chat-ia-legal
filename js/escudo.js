// NormaGo · escudo de datos personales (v1, 27-nov-2026).
// Tapa DNI, RUC, celulares, correos, tarjetas, cuentas y placas ANTES de enviar la consulta.
// La misma lógica corre también en el servidor (legal-chat), por si alguien llama directo a la función.
// Los números de leyes, expedientes y casaciones (con guiones o menos dígitos) no se tocan.
(() => {
  const REGLAS = [
    ['[CORREO]', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
    ['[TARJETA]', /\b\d{4}([ -]?)\d{4}\1\d{4}\1\d{1,7}\b/g],
    ['[CUENTA]', /\b\d{20}\b/g],
    ['[TARJETA]', /\b\d{13,19}\b/g],
    ['[RUC]', /\b(?:10|15|17|20)\d{9}\b/g],
    ['[CELULAR]', /(?:\+?51[ -]?)?\b9\d{2}[ -]?\d{3}[ -]?\d{3}\b/g],
    ['[DNI]', /\b\d{8}\b/g],
    ['[PLACA]', /\b[A-Z]{3}-\d{3}\b|\b[A-Z]\d[A-Z]-\d{3}\b/g],
  ];
  // Devuelve { texto, tipos } con los datos tapados y la lista de lo que se tapó
  function tapar(t) {
    const tipos = new Set();
    let s = String(t);
    for (const [marca, re] of REGLAS) s = s.replace(re, () => { tipos.add(marca); return marca; });
    return { texto: s, tipos: [...tipos] };
  }
  window.NormaGoEscudo = { tapar };
})();
