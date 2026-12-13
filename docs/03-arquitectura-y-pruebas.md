# PerfuCalc · Arquitectura, pruebas y funcionamiento sin conexión (fases 4, 5, 7 y 10)

Versión 0.15.0 · 13/12/2026

## Estructura

El prototipo de un solo archivo (`prototipo/index.html`, que se conserva como histórico) se ha separado en piezas independientes dentro de `app/`:

| Pieza | Archivo | Qué hace |
|---|---|---|
| Motor de cálculo | `app/js/motor.js` | Funciones puras: lectura de números, unidades, peso, cálculo de dosis ↔ ml/h, límites, tramos de efecto, instrucción para enfermería, presentaciones y dilución estándar o personalizada. No toca la página. |
| Motor de hiponatremia | `app/js/hiponatremia.js` | Funciones puras del módulo de sodio: clasificación, bolo, objetivos, límites, Furst, sobrecorrección y seguimiento. |
| Aviso importante | `app/js/aviso.js` | Función pura que decide cuándo mostrar el aviso legal (cada apertura y restauración de la app). |
| Biblioteca de fármacos | `app/datos/biblioteca.json` | Datos con el modelo del documento 01: presentaciones, diluciones, rangos, límites, avisos, efecto y campos de revisión. Lleva nombre, versión y fecha. |
| Comprobación de la biblioteca | `app/js/validar-biblioteca.js` | Revisa la estructura y la coherencia de la biblioteca. **La app no calcula con una biblioteca que no la pase.** |
| Interfaz | `app/js/ui.js`, `app/css/estilos.css`, `app/index.html` | Recoge datos y pinta lo que devuelve el motor. No calcula. |
| Pruebas | `app/pruebas/index.html`, `app/pruebas/pruebas.js` | Pruebas automáticas que se ejecutan en el navegador. |
| Sin conexión | `app/sw.js`, `app/manifest.webmanifest`, `app/iconos/`, `app/js/version.js` | Instalación como app y funcionamiento sin internet (ver abajo). |

Para cambiar un fármaco basta con editar `biblioteca.json`; no hace falta tocar el código.

## Reglas que comprueba el validador de la biblioteca

- Nombre, versión y fecha de la biblioteca; id único por fármaco.
- Rango habitual y límite duro completos, con mínimo < máximo < límite duro.
- Máximo de una dilución concreta ≤ límite duro.
- Presentaciones y diluciones con valores positivos, forma y diluyente reconocidos y unidades convertibles a la unidad de dosis.
- Con cada presentación, el volumen de fármaco cabe en el volumen final.
- Tramos de efecto en orden creciente, con el último abierto.

## Pruebas automáticas

250 casos en 21 grupos, con los valores esperados calculados a mano. Todos pasan (13/12/2026, versión 0.15.0).

- Lectura de números y formato, unidades y peso.
- Dosis → ml/h en los 11 fármacos de ejemplo, límites blandos y duros, entradas erróneas.
- Cálculo inverso, incluida la ida y vuelta en todos los fármacos y diluciones.
- Tramos de efecto de la dopamina.
- Texto exacto de la instrucción para enfermería en todas las formas (envases enteros, medio, ml sueltos, jeringa, imposible).
- Biblioteca: la actual es correcta y el validador detecta 14 tipos de error provocados a propósito.
- Hiponatremia: clasificación, indicación del bolo (cada rama y frontera), bolo, objetivos, límites, sobrecorrección, Furst, seguimiento y sus textos y avisos (subida, bajada, sin cambios, subida mayor de la esperada, y orden de los mensajes cuando el sodio baja).
- Unidades del laboratorio (mmol/L y mEq/L).
- «¿Qué está pasando aquí?»: dosis de una mezcla cualquiera a partir del ritmo (dopamina en mg y en ampollas, sin peso, límite, fuera de rango, noradrenalina, amiodarona, insulina), cifras significativas y coincidencia con el cálculo inverso en todas las diluciones de la biblioteca.
- Presentaciones de CIMA (cartel o desplegable) y dilución estándar o personalizada: valores por defecto, «Personalizar» vacía los campos, cálculo e instrucción con dilución personalizada (p. ej., dopamina 400 mg en 250 ml, 70 kg, 5 mcg/kg/min → 13,125 ml/h), mezcla que no cabe, límite duro, jeringa, cálculo inverso, volver a estándar y cambio de fármaco.
- Aviso importante: se muestra al abrir y al restaurar la app de memoria, no al cambiar de pestaña, aunque quede la aceptación antigua guardada; empieza visible con «Entrar» desactivado y no se guarda la aceptación.
- Sin conexión: manifiesto e iconos, versión de `sw.js` igual a `js/version.js`, todos los archivos de la caché existen, todo módulo importado y todo archivo enlazado está en la caché, y la página no carga nada de fuera.

**Regla de trabajo:** antes de publicar una versión, abrir `pruebas/index.html` y comprobar que pasan todas. Cada función nueva llega con sus casos.

Las pruebas de la biblioteca usan los datos de ejemplo. Cuando se sustituyan por los datos verificados, habrá que recalcular a mano los casos de «Dosis → ml/h» y de la instrucción.

## Comprobación de regresión

Se ejecutaron 43 escenarios de uso (fármacos, presentaciones, diluciones, límites, cálculo inverso, limpiar datos y módulo de hiponatremia) en el prototipo antiguo y en la versión nueva. El texto mostrado fue idéntico en los 43.

## Hallazgo del validador

En el cloruro potásico por vía central (datos de ejemplo), el máximo habitual de la dilución (20 mEq/h) es igual al límite duro (20 mEq/h): no hay zona de aviso entre ambos. Se permite de momento; revisar al verificar el fármaco.

## Cómo abrirla en local

Al estar en varios archivos, la app necesita un servidor local (no basta con abrir el archivo). Desde la carpeta del proyecto (`Escritorio/PerfuCalc`):

```bash
python3 -m http.server 8765 --directory app
```

Después, abrir `http://localhost:8765` (calculadora) o `http://localhost:8765/pruebas/index.html` (pruebas).

## Funcionamiento sin conexión (fase 4)

La app es una PWA: se instala desde el navegador (Safari: Compartir → «Añadir a pantalla de inicio»; Chrome: «Instalar aplicación») sin pasar por ninguna tienda.

- **Caché por versión.** `sw.js` guarda todos los archivos de una versión juntos, en una caché con su número. La app nunca mezcla código de una versión con la biblioteca de otra.
- **Actualización con aviso.** La versión nueva se descarga en segundo plano y aparece el aviso «Hay una versión nueva» con el botón «Actualizar». No cambia sola a mitad de un cálculo. Al actualizar se borra la caché anterior.
- **Pie de página:** muestra la versión de la app y «disponible sin conexión» cuando el modo sin conexión está activo.
- **Sin recursos externos.** Se han quitado las fuentes de Google: la página usa las del sistema. Así funciona sin internet y no envía la dirección IP del usuario a terceros.
- **Al publicar una versión nueva:** subir `VERSION` en `sw.js` y `VERSION_APP` en `js/version.js` (deben coincidir) y añadir a `ARCHIVOS` cualquier archivo nuevo. Las pruebas avisan si se olvida.

Comprobado en el navegador (13/12/2026): con el servidor apagado la app abre y calcula; al publicar una versión de prueba aparece el aviso, «Actualizar» carga la nueva y borra la caché antigua. Las pruebas del grupo «Sin conexión» detectan las cuatro averías provocadas a propósito (archivo fuera de la caché, icono fuera de la caché, versiones distintas, recurso externo).

**Limitaciones:** el enlace de vista previa de Claude no permite instalarla; hace falta una dirección propia con https (GitHub Pages). En iPhone hay que instalarla en la pantalla de inicio: si solo se abre en Safari, iOS puede borrar los datos tras días sin uso. La preferencia de unidad del sodio es de cada dispositivo. El aviso importante no se guarda: se acepta en cada apertura.

## Control de versiones y publicación (fase 10)

**Numeración (desde la 0.14.0, 13/12/2026):** tres números, `mayor.menor.revisión`.

- **Revisión** (0.14.0 → 0.14.1): correcciones, cambios de textos o de diseño que no añaden funciones.
- **Menor** (0.14.x → 0.15.0): una función nueva (un módulo, un modo de cálculo, una pantalla).
- **Mayor** (0.x → 1.0.0): la primera versión con datos verificados para uso real; después, cambios que obliguen a volver a validar.
- La biblioteca de fármacos lleva su propia numeración con el mismo formato (ahora 0.7.0). El validador y las pruebas rechazan una versión que no tenga tres números.


- El proyecto (`app/`, `docs/`, `prototipo/`) está en un repositorio git local desde el 13/12/2026.
- `.github/workflows/publicar.yml` publica la carpeta `app/` en GitHub Pages cada vez que se sube un cambio a la rama `main`.
- Para usar GitHub Pages gratis, el repositorio debe ser **público**: los documentos de `docs/` también se verán.

## Pendiente

- Crear la cuenta de GitHub, subir el repositorio y activar Pages (ver la guía `04-publicar-en-github.md`).
- Probar la instalación en un iPhone y un Android reales.
- Ejecutar las pruebas automáticamente al subir cada cambio (necesita un navegador sin pantalla en GitHub Actions).
