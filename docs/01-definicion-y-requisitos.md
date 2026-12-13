# PerfuCalc — Definición y requisitos (Fases 0 y 1)

Versión 0.7 · Borrador · 11/12/2026

> ⚠️ Todas las presentaciones, diluciones y límites de este documento son un **borrador de trabajo**.
> Cada dato debe verificarse con la ficha técnica (CIMA-AEMPS) y con el servicio de farmacia antes de usarse.

---

## Fase 0 · Definición del problema

### Objetivo
Calcular en menos de 10 segundos, y con el menor riesgo de error posible, el **ritmo en ml/h** para programar la bomba
a partir de la dosis prescrita, en las perfusiones IV habituales del paciente adulto hospitalizado.

### Usuario principal
Médico de medicina interna: planta, guardias y turnos de tarde. Más adelante, cualquier médico o enfermera de adultos
en hospitales públicos españoles.

### Contexto de uso
- Móvil personal a pie de cama y ordenador del puesto de trabajo, así que el diseño debe ser **responsive**.
- Con prisa e interrupciones, y a veces sin cobertura, así que debe **funcionar sin conexión**.
- Sin datos identificativos de pacientes.

### Alcance
| Dentro del alcance | Fuera del alcance (por ahora) |
|---|---|
| Adultos | Pediatría y neonatos |
| Vasoactivos, antiarrítmicos, insulina, iones, sedoanalgesia de planta/UCI, diuréticos, anticoagulación IV… | Fármacos exclusivos de anestesia en quirófano |
| Perfusión continua | Bolos, dosis de carga y pautas intermitentes (versión 2) |
| Dosis → ml/h y ml/h → dosis | Tablas de ritmos (versión 2) |

### Estrategia de distribución y regulación
Que la app se use de forma universal en hospitales españoles la convierte casi con seguridad en un **producto sanitario**
(Reglamento UE 2017/745, MDR, regla 11: probablemente clase IIa). Esto implica marcado CE con organismo notificado,
sistema de calidad (ISO 13485), ciclo de vida del software (IEC 62304) y gestión de riesgos (ISO 14971).

Se propone avanzar por etapas para no bloquear el proyecto:
1. **Herramienta personal**: la desarrollas, la pruebas y la usas en paralelo con tu método actual.
2. **Piloto en tu hospital**: posible amparo en la exención de fabricación interna del MDR (art. 5.5), con farmacia y
   la dirección médica implicadas.
3. **Distribución general**: marcado CE, o alianza con una institución o sociedad científica (SEMI, SEFH…).

**Implicación práctica desde hoy:** documentar requisitos, riesgos, pruebas y versiones desde el primer día
(este documento es el primero) ahorra rehacer trabajo si se llega a la etapa 3.

---

## Fase 1 · Requisitos

### Requisitos funcionales — MVP
| ID | Requisito |
|---|---|
| RF-01 | Seleccionar un fármaco de una biblioteca, con búsqueda por nombre genérico y comercial. |
| RF-02 | Por defecto se elige la **concentración estándar** del fármaco: los campos de cantidad de principio activo y volumen final aparecen rellenos (solo lectura) y la instrucción para enfermería visible. La pantalla indica que la dilución estándar está **sin verificar** mientras los datos sean de ejemplo (13/12/2026). |
| RF-03 | Si el fármaco tiene varias diluciones estándar (por ejemplo, "estándar" y "concentrada/restricción hídrica"), se elige entre ellas dentro de «Concentración estándar». |
| RF-04 | Introducir el peso (kg) solo cuando la unidad de dosis lo requiera (por ejemplo, mcg/kg/min). |
| RF-05 | Introducir la dosis prescrita en la **unidad propia del fármaco**, fija y siempre visible. |
| RF-06 | Mostrar el resultado en **ml/h**, con un número razonable de decimales (1 decimal para las bombas habituales). |
| RF-07 | Mostrar el **desarrollo del cálculo** (concentración resultante y fórmula con valores) para poder verificarlo. |
| RF-08 | Mostrar la **instrucción para enfermería** como orden verbal, generada a partir de la presentación, la dilución y el ritmo calculado. Ejemplo: *"Carga dos ampollas de NORADRENALINA de 10 mg en un suero glucosado al 5 % de 100 ml y empieza a 4,2 ml/h."* Debajo, en letra menor y cursiva, la nota *"(sacar 20 ml del suero al empezar)"*, con el volumen de fármaco añadido. Si el fármaco tiene varias presentaciones, el envase se nombra por su contenido y volumen (*"dos ampollas de NORADRENALINA de 4 mg/4 ml"*); si solo tiene una, basta con el contenido (*"un vial de DOBUTAMINA de 250 mg"*). El número de ampollas va en palabras, incluidas las medias ("dos ampollas y media"). En diluciones en jeringa: *"…en una jeringa de 50 ml, completa con suero fisiológico hasta 50 ml y empieza a…"*. El ritmo solo aparece si el cálculo es válido (o la dosis fuera de rango está confirmada). Si el volumen de fármaco supera el volumen final, se avisa de que no se puede preparar. |
| RF-09 | **Límite blando**: aviso visible si la dosis está fuera del rango habitual, que obliga a confirmar. |
| RF-10 | **Límite duro**: bloqueo si la dosis supera el máximo de seguridad. |
| RF-11 | Avisos específicos por fármaco (por ejemplo, "vía central obligatoria", "no mezclar con…", "fotoproteger"). |
| RF-12 | Mostrar la versión y la fecha de la biblioteca de fármacos. |
| RF-13 | Aviso legal («Aviso importante») **cada vez que se abre la app** (en el navegador o instalada en el móvil, también si el sistema la restaura de memoria), antes de nada: herramienta de apoyo para profesionales, prototipo con datos sin verificar, sin marcado CE, no sustituye el juicio clínico ni la doble verificación, y responsabilidad de quien la usa. Breve, con letra grande, y cabe en una pantalla de 6" con la casilla. Obliga a marcar la casilla «Lo entiendo, vamos a trabajar…» para activar «Entrar». No se guarda la aceptación (decisión del autor, 13/12/2026; desde la 0.14.4). Se puede releer desde el pie de página. |
| RF-14 | **Perfiles de dilución**: la app trae un perfil por defecto y permite cargar o seleccionar el perfil de un hospital concreto. Cada perfil está identificado con nombre, versión, fecha y fuente. |
| RF-15 | **Presentaciones comercializadas** (CIMA, 13/12/2026; varias marcas de la misma presentación cuentan como una). Con una sola presentación, un cartel fijo: «Presentación estándar: ampollas de 40 mg/ml en 5 ml». Con varias, un **desplegable**. Cambiar la presentación solo cambia la instrucción de preparación. |
| RF-16 | Botón **Limpiar datos**: borra peso y dosis y devuelve la dilución a «Concentración estándar» con la primera presentación. |
| RF-17 | Botón **Cambiar fármaco**: vuelve a la pantalla de selección. En el móvil, selección y cálculo son dos pantallas distintas. |
| RF-18 | En la pantalla de cálculo y en la instrucción para enfermería, el nombre del fármaco aparece **completo en mayúsculas** (NORADRENALINA). En la lista, en formato normal (Noradrenalina). |
| RF-19 | **Cálculo inverso (ml/h → dosis)**: la unidad del campo de dosis es un desplegable con la unidad del fármaco y "ml/h". En ml/h el campo pasa a llamarse "Ritmo actual de la bomba" y el resultado, "Dosis administrada". Al cambiar de modo, el valor calculado pasa al campo nuevo. En este modo no se bloquea el resultado: si la dosis está fuera de rango o por encima del límite de seguridad, se muestra con aviso de color. |
| RF-20 | **Párrafo de mecanismo de acción** en los fármacos que lo requieran (vasoactivos). En los de efecto dependiente de la dosis (p. ej., dopamina), se muestran además los **tramos de efecto** (dopaminérgico, beta-1, alfa-1) y se resalta el tramo de la dosis actual. |
| RF-21 | **«¿Qué está pasando aquí?»** (13/12/2026): una de las dos opciones de la pantalla de inicio (RF-22). Para una perfusión ya puesta por otra persona: se elige el fármaco y se introduce la cantidad de fármaco de la mezcla (en mg, mcg, UI… o en ampollas/viales de la biblioteca), el volumen total de la mezcla, el ritmo de la bomba y el peso (opcional). La mezcla puede ser cualquiera, no hace falta que sea una dilución de la biblioteca. Muestra la dosis en la unidad de prescripción del fármaco (grande) y en absoluta (mg/h y mg/min) y relativa al peso (mcg/kg/h y mcg/kg/min); en fármacos que no van por masa, en su unidad (UI/h, UI/kg/h…). Muestra las mismas aclaraciones del fármaco que la calculadora (alto riesgo, mecanismo de acción, avisos y tramos de efecto, siempre visibles). Informa del rango habitual, del límite de seguridad y del tramo de efecto, sin bloquear. Si la cantidad se da en envases, indica el volumen de fármaco y recuerda sumarlo si no se sacó del suero; avisa si no cabe en el volumen. |
| RF-22 | **Pantalla de inicio con dos opciones** (13/12/2026, en prueba): tras el aviso legal, solo dos botones grandes: «¿Qué está pasando aquí?» (RF-21) y «Elige fármaco» (lista y calculadora). La lista tiene «← Inicio»; la calculadora de un fármaco vuelve a la lista con «← Cambiar fármaco», y «¿Qué está pasando aquí?» vuelve al inicio. Se conservan los datos al ir y volver. |
| RF-23 | **Concentración estándar o Personalizar** (decisión del autor, 13/12/2026): dos opciones en «Dilución». «Personalizar» vacía la cantidad de fármaco, la presentación (si hay varias) y el volumen de suero; se escribe la cantidad (en la unidad de la dilución estándar), el volumen final y el diluyente (SF 0,9 % o SG 5 %), y el cálculo y la instrucción se rehacen con las mismas comprobaciones (límites, el fármaco no cabe en el volumen). Sin presentación elegida no se muestra la instrucción. Se conserva el envase de la estándar (bolsa o jeringa). Volver a «Concentración estándar» restaura sus valores; cambiar de fármaco o «Limpiar datos» vuelven a la estándar. Aviso en pantalla: comprobar la compatibilidad y la estabilidad de la mezcla. |

### Requisitos no funcionales
| ID | Requisito |
|---|---|
| RNF-01 | Funciona **sin conexión** una vez instalada (PWA). |
| RNF-02 | Adaptable a móvil y escritorio. |
| RNF-03 | De fármaco a resultado en **≤ 4 interacciones**. |
| RNF-04 | **No almacena ni transmite datos de pacientes.** |
| RNF-05 | La biblioteca de fármacos es un archivo de datos separado del código, versionado y con registro de cambios. |
| RNF-06 | El motor de cálculo es independiente de la interfaz y está cubierto al 100 % por pruebas automáticas. |
| RNF-07 | Accesible: buen contraste, tamaño de letra ajustable, utilizable con una mano. |

### Requisitos de seguridad (prevención de errores de medicación)
| ID | Requisito |
|---|---|
| RS-01 | La unidad (mcg, mg, UI, mEq, g) es inseparable del número y destacada; mcg y mg se distinguen visualmente. |
| RS-02 | Admitir coma o punto decimal; no mostrar ceros a la derecha ("5" y no "5,0") y poner siempre el cero a la izquierda ("0,5"). |
| RS-03 | Validar el peso: aviso por debajo de 30 kg o por encima de 200 kg, y bloqueo con valores imposibles. |
| RS-04 | Indicar si la dosis se expresa como **base o como sal** cuando haya diferencia (por ejemplo, noradrenalina base frente a tartrato). |
| RS-05 | Fármacos de alto riesgo (ISMP) marcados visualmente: potasio IV, insulina, heparina, opioides, etc. |
| RS-06 | Al cambiar de fármaco se reinician la dosis y la dilución: nunca se arrastran valores del fármaco anterior. |
| RS-07 | ~~Mayúsculas resaltadas (*Tall Man*) en la lista~~ → Descartado (11/12/2026): en la lista los nombres van en formato normal. La distinción se hace en la pantalla de cálculo, donde el nombre va completo en mayúsculas (RF-18). |

### Unidades de dosis soportadas
`mcg/kg/min` · `mcg/min` · `mcg/kg/h` · `mg/kg/h` · `mg/h` · `mg/min` · `g/h` · `UI/h` · `UI/kg/h` · `mEq/h` · `ml/h` (directo)

### Fórmula general
```
concentración (unidad/ml) = cantidad total de fármaco / volumen final (ml)

ml/h = dosis × [peso si /kg] × [60 si /min] / concentración
```
(con conversión previa de mg ↔ mcg ↔ g cuando la unidad de dosis y la de concentración difieran)

---

## Modelo de datos de un fármaco (borrador)

```json
{
  "id": "noradrenalina",
  "nombre": "Noradrenalina",
  "nombresComerciales": ["Noradrenalina B. Braun"],
  "altoRiesgo": true,
  "presentaciones": [
    { "concentracion": 1, "unidad": "mg", "volumenEnvase_ml": 10, "forma": "ampolla", "expresadoComo": "VERIFICAR base / tartrato" },
    { "concentracion": 1, "unidad": "mg", "volumenEnvase_ml": 4,  "forma": "ampolla", "expresadoComo": "VERIFICAR" }
  ],
  "diluciones": [
    {
      "nombre": "Estándar",
      "cantidad": 20, "unidad": "mg",
      "volumenFinal_ml": 100,
      "diluyente": "SG 5 %",
      "maximoHabitual": null,
      "nota": null
    }
  ],
  "unidadDosis": "mcg/kg/min",
  "rangoHabitual": { "min": null, "max": null },
  "limiteDuro":   { "max": null },
  "avisos": ["Vía central preferente"],
  "fuente": "Ficha técnica CIMA + protocolo de farmacia de [hospital]",
  "revisadoPor": "",
  "fechaRevision": ""
}
```
Los valores marcados `null` o `VERIFICAR` se completan **solo** con fuentes verificadas.

---

## Biblioteca inicial — lista de trabajo

Fármacos candidatos para el MVP, a priorizar y completar. Presentaciones, diluciones y límites: **pendientes de verificar**.

| Grupo | Fármaco | Unidad de dosis típica | Prioridad MVP |
|---|---|---|---|
| Vasoactivos | Noradrenalina | mcg/kg/min | ⭐ |
| | Dobutamina | mcg/kg/min | ⭐ |
| | Dopamina | mcg/kg/min | ⭐ |
| | Adrenalina | mcg/kg/min o mcg/min | |
| | Nitroglicerina | mcg/min | ⭐ |
| | Levosimendán | mcg/kg/min | |
| | Isoprenalina (isoproterenol) | mcg/min | ⭐ |
| Antihipertensivos | Labetalol | mg/h | |
| | Urapidil | mg/h | |
| | Esmolol | mcg/kg/min | |
| Antiarrítmicos | Amiodarona | mg/h (o mg en 24 h) | ⭐ |
| | Diltiazem | mg/h | |
| Endocrino | Insulina rápida | UI/h | ⭐ |
| Iones | Cloruro potásico | mEq/h | ⭐ |
| | Sulfato de magnesio | g/h | |
| | Fosfato | mmol/h | |
| | Bicarbonato 1 M | mEq/h | |
| Diuréticos | Furosemida | mg/h | ⭐ |
| Anticoagulación | Heparina sódica | UI/kg/h o UI/h | (versión 2) |
| Sedoanalgesia | Morfina | mg/h | ⭐ |
| | Midazolam | mg/h o mg/kg/h | |
| | Fentanilo | mcg/h | |
| Digestivo | Somatostatina | mcg/h | |
| | Octreótida | mcg/h | |
| | Pantoprazol / omeprazol | mg/h | |
| Otros | Naloxona | mg/h | |
| | Flumazenilo | mg/h | ⭐ |

---

## Fuentes de la biblioteca de fármacos

**Hallazgo (11/12/2026):** no se ha encontrado una guía nacional española de concentraciones estandarizadas para
perfusión continua en adultos. Las guías hospitalarias públicas localizadas son de 2011 a 2017 y cada hospital usa
sus propias diluciones. Por eso la app se diseña con **perfiles de dilución** (RF-14), y el perfil por defecto se
construye a partir de fuentes por capas:

| Capa | Fuente | Para qué |
|---|---|---|
| 1. Presentaciones | **CIMA – AEMPS** (fichas técnicas) | Ampollas y viales comercializados en España, concentración, expresión base/sal, diluyentes y estabilidad. Fuente oficial y actualizada. |
| 2. Concentraciones estándar | Artículo de estandarización de perfusiones en UCI de adultos de un hospital español (OFIL, 2025, vol. 35 n.º 4) | Criterio para elegir la dilución por defecto (estabilidad, peso de 70 kg, viales disponibles). **Pendiente de leer.** |
| 3. Contraste | Guías hospitalarias públicas (p. ej., Guía de administración parenteral en Urgencias del HU Burgos, 2.ª ed.) | Comprobar que las diluciones elegidas son habituales en la práctica española. |
| 4. Fármacos de alto riesgo | Ministerio de Sanidad – Recomendaciones para el uso seguro de los medicamentos de alto riesgo (2023) | Lista de fármacos que llevan marca de alto riesgo (RS-05). |
| 5. Rangos de dosis y límites | Ficha técnica (capa 1) más bibliografía clínica de referencia | Límites blando y duro. Cada límite cita su fuente. |

Regla: **ningún dato entra en la biblioteca sin una fuente citada y sin una segunda verificación.**

---

## Decisiones pendientes
1. ~~Fármacos del MVP~~ → Decidido (11): noradrenalina, dobutamina, dopamina (añadida el 11/12/2026), nitroglicerina, isoprenalina, amiodarona,
   insulina rápida, cloruro potásico, furosemida, morfina y flumazenilo. La heparina pasa a la versión 2.
2. ~~Fuente de las diluciones estándar~~ → Decidido: una guía de referencia en lugar del protocolo de un hospital.
   Enfoque por capas (ver "Fuentes").
3. ~~Verificación~~ → Decidido: de momento la hace el propio autor. Para reducir el riesgo de una sola persona:
   - Cada fármaco se verifica **dos veces, en días distintos**, contra la fuente original (no contra la propia ficha).
   - Se registra en cada fármaco quién lo revisó, cuándo y contra qué fuente.
   - Antes del piloto en el hospital (etapa 2) se añadirá una verificación externa (farmacia).
4. ~~Nombre~~ → Decidido: **PerfuCalc** (13/12/2026), con la C mayúscula en medio. Sustituye al provisional «Simple Infussion». No se encontraron apps, marcas ni dominios con ese nombre (búsqueda orientativa del 13/12/2026; pendiente de confirmar en OEPM y TMview antes de registrar).
5. **Correo de contacto** (pendiente, 13/12/2026): añadir en la app una dirección para enviar sugerencias, críticas y fallos. Se hará cuando haya dominio propio con servidor de correo (p. ej., @perfucalc.es), no con un correo personal.
