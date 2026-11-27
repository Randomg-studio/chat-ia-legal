// NormaGo · escudo de datos personales (v2, 27-nov-2026; Manual de Seguridad NG-SEG-001 §03–04).
// Tapa DNI, RUC, celulares, correos, tarjetas, cuentas, placas, direcciones y nombres que siguen a palabras
// como «mi cliente», «el demandado», «señora»… ANTES de enviar la consulta. La persona revisa y vuelve a enviar.
// La misma lógica corre en el servidor (legal-chat): si allí aparece algún dato, la consulta se rechaza sin llegar a la IA.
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
    ['[DOMICILIO]', /\b(?:Av(?:enida)?\.?|Jr\.?|Jir[oó]n|Calle|Psje\.?|Pasaje|Mz\.?|Manzana|Urb\.?|Urbanizaci[oó]n)\s+[A-ZÁÉÍÓÚÑ0-9][^\n,;]{1,40}?\d+[A-Za-z]?\b/g],
  ];
  // Nombre propio (2 a 4 palabras con mayúscula) que sigue a una palabra que habla de una persona («mi cliente», «la demandada»…)
  const NOMBRE = /(?<![A-Za-zÀ-ÿ])(de nombre|[A-Za-zÀ-ÿ]+\.?)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñü]+(?:\s+(?:de\s+(?:la\s+|los\s+)?)?[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+){1,3})(?![A-Za-zÀ-ÿ])/g;
  const QUIEN = new Set(('cliente clienta demandante demandado demandada denunciante denunciado denunciada imputado imputada investigado investigada ' +
    'acusado acusada agraviado agraviada víctima victima testigo menor trabajador trabajadora empleado empleada inquilino inquilina arrendatario arrendataria ' +
    'esposo esposa hijo hija hermano hermana madre padre señor señora sr. sra. don doña llamado llamada de nombre').split(' ').concat(['de nombre']));
  const LETRAS = 'ABCDEFGHIJ';
  // Devuelve { texto, tipos } con los datos tapados y la lista de lo que se tapó
  function tapar(t) {
    const tipos = new Set();
    let s = String(t);
    for (const [marca, re] of REGLAS) s = s.replace(re, () => { tipos.add(marca); return marca; });
    const vistos = new Map();
    s = s.replace(NOMBRE, (m, quien, nombre) => {
      if (!QUIEN.has(quien.toLowerCase())) return m;
      if (!vistos.has(nombre)) vistos.set(nombre, `[PERSONA_${LETRAS[Math.min(vistos.size, 9)]}]`);
      tipos.add('[PERSONA]');
      return `${quien} ${vistos.get(nombre)}`;
    });
    return { texto: s, tipos: [...tipos] };
  }
  window.NormaGoEscudo = { tapar };
})();
