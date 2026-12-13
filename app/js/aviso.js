/* PerfuCalc · Aviso importante (RF-13)
   Hay que aceptarlo cada vez que se abre la app, en el navegador o instalada en el móvil (decisión del autor, 13/12/2026).
   La aceptación no se guarda. Funciones puras: sin página ni estado. */

/** Clave en la que las versiones hasta la 0.14.3 guardaban la aceptación. Ya no se usa: se borra al arrancar. */
export const CLAVE_AVISO_ANTIGUA = 'si-aviso';

/**
 * ¿Hay que mostrar el aviso ante este evento?
 *   { tipo: 'carga' }                       → sí: cada vez que se abre la app.
 *   { tipo: 'pageshow', persisted: true }   → sí: el sistema la restaura de memoria (p. ej., al volver a abrirla desde el icono).
 *   { tipo: 'pageshow', persisted: false }  → no: es la carga normal, que ya lo muestra.
 *   { tipo: 'visibilitychange' } u otros    → no: cambiar de pestaña o de app no obliga a aceptarlo otra vez.
 */
export function debeMostrarAviso(evento = {}) {
  if (evento.tipo === 'carga') return true;
  if (evento.tipo === 'pageshow') return evento.persisted === true;
  return false;
}
