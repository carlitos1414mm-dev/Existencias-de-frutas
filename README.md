# Existencias de Frutas (PWA offline + voz)

App para capturar existencias de frutas por tarimas y piezas, con comandos de voz.
Funciona sin internet una vez instalada (Android e iPhone).

## Archivos (sube TODOS a la raíz del repositorio)
index.html · styles.css · parser.js · app.js · sw.js · manifest.json
icon-192.png · icon-512.png · icon-maskable-512.png · apple-touch-icon.png · .nojekyll

## Subir a GitHub Pages
1. Crea un repositorio nuevo (por ejemplo `existencias-frutas`) y sube todos los archivos a la raíz.
2. Settings → Pages → Source: `Deploy from a branch` → Branch: `main` / `(root)` → Save.
3. Espera 1–2 minutos. Tu app queda en `https://TU-USUARIO.github.io/existencias-frutas/`.

## Instalar para usar sin internet
- **Android (Chrome):** abre la URL → menú ⋮ → *Instalar app* / *Agregar a pantalla principal*.
- **iPhone (Safari):** abre la URL → botón Compartir → *Agregar a pantalla de inicio*.
Abre la app una vez con internet para que se guarde todo; después abre sin conexión.

## Comandos de voz
Capturar (reemplaza lo guardado):
- "Mango 3 tarimas y 20 piezas" · "Uva blanca cinco tarimas" · "Piña 45 piezas"
- "Plátano 3 tarimas más 12 más 8" · "Papa media tarima y 10"
- "Agrega 12 a tomate" (suma a lo que ya hay)
- Solo la fruta ("fresa") la selecciona; luego "3 tarimas y 20" captura en ella

Administrar:
- "Borra sandía" · "Cuánto hay de mango" · "Dime todo"
- "La tarima de uva roja es 50" · "Nueva fruta limón 40 por tarima"
- "Selecciona cebolla" · "Guardar" · "Limpiar"
- "Exportar imagen" · "Exportar texto"
- "Limpiar día" → "Confirmar" o "Cancelar"

Números en dígitos o palabras ("treinta y cinco"). Si dos frutas coinciden (uva blanca / uva roja)
la app pregunta cuál. También puedes escribir los comandos en el cuadro de arriba.

## Notas sobre la voz
- El reconocimiento de voz lo hace el navegador del teléfono. En Android (Chrome) normalmente
  **necesita internet**; sin conexión la app sigue funcionando y puedes escribir los comandos
  o usar el micrófono del teclado (el cuadro de arriba).
- En iPhone, la voz puede no funcionar dentro del icono instalado; en ese caso ábrela desde Safari
  o usa el micrófono del teclado en el cuadro de comandos.
- Los datos (capturas, frutas nuevas, tarimas editadas) se guardan en el teléfono; "Limpiar día" los borra.

## Actualizar la app
Al cambiar archivos, sube también `sw.js` con otro número en `const CACHE = 'frutas-v2'`
para que los teléfonos descarguen la versión nueva.

## v3 — Fill Rate (nuevo, diciembre 2026)

Nueva pestaña **Fill Rate** arriba de la app (la de Existencias queda igual, sin perder capturas).

1. **Escanear hoja:** botón "📸 Escanear hoja" (cámara o galería). Si la foto sale de lado, botón "↻ Girar foto" (0°/90°/180°/270°) antes de leerla. El lector OCR (Tesseract.js, español + inglés) se carga desde internet solo la primera vez que se escanea; la app por lo demás sigue siendo offline. Foto derecha, con buena luz y la hoja completa.
2. La hoja siempre tiene el mismo formato y se lee **desde el Código en adelante**: código, descripción, departamento, PED EN PZ, SURT EN PZ, PED EN CJ, SURT EN CJ y Fill Rate. Se ignora fecha, folio y tienda. Fill Rate = SURT EN PZ / PED EN PZ × 100 (se verifica también con cajas). Las filas que no cuadran con lo impreso o a las que les faltan números quedan marcadas para revisar, no se borran en silencio.
3. **Varias hojas:** tras leer una hoja aparecen dos botones: "➕ Agregar otra hoja" (escanea otra y se suma al mismo reporte; si un código se repite, queda el último) o "✅ Listo" (termina y muestra la tabla).
4. **Tabla dinámica:** una sola tabla con todo lo escaneado, para ya no buscar entre hojas lo que trae cada tarima. Buscador por nombre o código, y orden: peor fill rate primero (por defecto), por nombre (A–Z), mejor fill rate primero, o por **pedido en piezas de mayor a menor** (con opción de invertirlo a menor a mayor). Verde 100%, ámbar 90–99%, rojo menos de 90%. Toca una fila para corregir cualquier dato; el fill rate se recalcula solo. Resumen arriba: productos, pedido y surtido total en PZ, fill rate general y cuántos están por debajo de 100% (con los peores).
5. El reporte se guarda en el teléfono (localStorage `existencias_frutas_fillrate_v1`). Botones TXT, Imagen y Limpiar reporte. Botón "Probar con datos de ejemplo" carga 9 filas reales de la hoja del 06-12-2026 (una al 80% para ver el color rojo).
6. **Casilla de Revisión (v3.1):** cada fila lleva una casilla "Revisar". Al tocarla se abre un teclado numérico propio dentro de la app (dígitos 0–9, botón de signo **+/−**, borrar y ✓, todo grande para tocar en el trabajo; no abre el teclado del teléfono). Palomita sin número = casilla y fila en **VERDE ✓** (está bien). Con número: **−5 = FALTANTE** y **+5 = SOBRANTE**, ambos en **ROJO**. Se puede corregir tocando de nuevo la casilla (cambiar número o signo, volver a verde, o "Quitar marca"). La marca se guarda con el reporte y sale en la exportación TXT e imagen (OK / −5 / +5).
7. **Splash del gallo (v3.3):** al abrir la app hay UNA LÍNEA horizontal a mitad de pantalla, de extremo a extremo. La gallina negra camina SOBRE la línea, de izquierda a derecha (~2.6 s), y va dejando escrito detrás el mensaje "Que no se te duerma el gallo" (la palabra "gallo" en dorado): cada letra aparece cuando la cabeza del gallo la alcanza, y al final el mensaje queda legible sobre la línea y el gallo termina parado al extremo derecho. La gallina es la de la planilla de 12 cuadros que mandó Carlos (`gallo-sprite.png`: 12 frames, fondo transparente, sin la franja de la marca de agua), animada por pasos con CSS (`steps(12)`). Dura unos 3 s y se quita solo; tocar la pantalla lo salta de inmediato. Solo aparece al cargar la app, no al cambiar de pestaña. Si algo falla, la app abre normal (el splash se esconde por CSS y por temporizador).

## Actualizar la app (v3)
Al cambiar archivos, sube también `sw.js` con otro número en `const CACHE = 'frutas-v3-4'`
para que los teléfonos descarguen la versión nueva. Archivos nuevos en v3: `fillrate.js`, `gallo-sprite.png` (incluido en `ASSETS` de `sw.js`).

## v3.4 — Splash blanco con letras doradas
El fondo del splash del gallo cambió de azul marino a **blanco** (`#ffffff`) y **todo** el mensaje "Que no se te duerma el gallo" va en **dorado oscuro** (`#8f6600`, contraste 5.16:1 sobre blanco), porque el gallo negro se perdía en el fondo azul. La línea de en medio ahora es gris oscuro (`#333333`) para que se vea sobre blanco. Nada más cambió: mismo gallo, mismo tiempo (~3 s), mismo toque para saltar.

## v3.6 — Escaneo posicional + tabla tipo Excel (corrección del escaneo)

El escaneo de v3 fallaba en el teléfono: mezclaba códigos y números de renglones vecinos (Ped PZ 150091, fills de 0% y 250%, descripciones ilegibles). Causa: el parser usaba el texto plano de Tesseract, cuyas líneas se rompen en esta tabla densa de letra chica, y más cuando la foto viene de lado. **El parser nuevo es posicional** (palabras con su caja y coordenadas, nunca líneas de texto plano): los códigos son anclas de renglón, los números se leen en un recorte de solo dígitos, y cada renglón se recorta solo, se endereza según la inclinación de la hoja y se lee aparte (PSM 7) — así un renglón ya no puede robar números del vecino. La foto se detecta sola aunque venga de lado (y sigue el botón "↻ Girar foto").

**Reglas de validación de la hoja real (las que pidió Carlos):**
- El fill rate casi siempre es 100: si Ped ≠ Surt, lo más probable es error de lectura, no faltante. La fila se marca para revisar y, si un lado es claramente válido y el otro no cuadra, el dudoso queda **en blanco** para corregir a mano — nunca se inventa un fill de 0% o 250%.
- Piezas = cajas × unidades por caja (la descripción trae `-->c12`, `-->c24`, `-->c60`…): si falta un número pero el otro lado y las unidades están claros, se calcula — solo cuando es exacto y coincide con fill 100; si no cuadra, queda en blanco.
- La hoja repite el código dentro de la descripción ("0150040 0150040 platano…"): ese segundo código se **elimina**, nunca es cantidad ni parte del nombre.

**Tabla tipo Excel:** ya no hay tarjetas ni lista de revisión separada. Una sola tabla como la hoja impresa (Código | Descripción | Ped PZ | Surt PZ | Ped CJ | Surt CJ | Fill % | Revisión), con rayas, que se desplaza de lado en el teléfono si hace falta. Las filas dudosas van **en amarillo dentro de la misma tabla** (con la etiqueta "revisar") y se corrigen **tocando la celda** (el fill se recalcula solo). La casilla de Revisión sigue igual (teclado propio: sin número + ✓ = verde OK; −N faltante o +N sobrante en rojo). Al leer una hoja, la tabla aparece directamente con las filas nuevas marcadas; luego "➕ Agregar otra hoja" o "✅ Listo".

**Medido en la foto real del 06-12-2026 (la misma que falló en el teléfono):** el parser viejo dejaba 35 de 55 renglones totalmente correctos y 21 para revisar (1 mal en silencio); el nuevo deja **42 de 55 totalmente correctos, 53 de 55 códigos leídos y 10 para revisar, 0 mal en silencio**. Dos renglones del final de la hoja (habanero, hierbabuena) no se leen en esta foto tan chueca y no aparecen: para eso hay un botón **"＋ Agregar producto"** bajo la tabla, que pone una fila amarilla vacía para llenarla tocando las celdas. El resto son renglones del final de la hoja (foto cortada y letra muy chica) que quedan en amarillo para corregir tocando. La prueba real sigue siendo escanear en el teléfono con la hoja derecha y buena luz.

**Tres errores que salieron al probar el parser nuevo en el navegador (ya corregidos):** 1) la detección de orientación paraba en la primera rotación con 5 "códigos" — el texto de lado produce fragmentos falsos que la disparaban; ahora prueba las tres rotaciones y se queda la mejor. 2) La pasada rápida iba a 800 px, donde las letras miden ~6 px y Tesseract no lee nada en ninguna orientación; ahora va a 1x (2048 px). 3) El preproceso subía el contraste 1.5 y eso borraba justo los códigos chicos del final de la hoja (50/55 con contraste, 54/55 sin él); ahora es solo escala de grises. También: `normDept` usaba `m.group(1)` (sintaxis de Python) y tronaba al encontrar un departamento FRUT_ — ahora es `m[1]`.

## v3.5 — Todas las letras en un solo dorado + canto del gallo
- **Un solo dorado para todas las letras:** se quitó el segundo tono (`#7a5500`) que llevaba solo la palabra "gallo"; ahora **todas** las letras son `#8f6600`. Antes de aparecer, cada letra es invisible (`opacity:0`), nunca se ve en gris.
- **Canto del gallo al abrir:** al arrancar el splash suena un canto de gallo (kikirikí) de 2 s, a **volumen moderado (0.5)** — se escucha claro, sin ser estridente — y no se repite (una sola vez, sin loop). El sonido va embebido en la app (`gallo-crow.js`, base64), así que suena sin internet. **Límite del navegador:** los navegadores, sobre todo en el teléfono, suelen bloquear el audio con sonido hasta el primer toque; por eso la app lo intenta al abrir y, si lo bloquean, suena con el **primer toque** en cualquier parte (o al tocar el splash para saltarlo). Arriba a la derecha del splash hay un botón **🔊** para repetir el canto. Si el audio falla, la app abre normal.
- **Crédito del canto:** "Rooster crowing" de Filo gèn', Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Rooster_crowing.ogg), licencia **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0), recortado a 2.0 s. (La opción CC0 de SFXMint no se pudo descargar sin clave de API, por eso se usó esta grabación libre con atribución.)

## v3.11 — Cantidad centrada y remarcada

En la lista del día de la pestaña Existencias, la columna **CANTIDAD** ahora va **centrada, en negrita y un poco más grande** que la descripción (antes iba pegada a la derecha), igual que en la app de Área 1 de Carlos, para que el número sea lo primero que se vea. El encabezado CANTIDAD también va centrado y la × para borrar sigue a la derecha sin tapar el número. El mismo ajuste va en la **imagen exportada** (📸 Imagen). El TXT no cambia (es texto plano, ahí no aplica centrar).

## v3.10 — Botón "Usar en Pz" en la calculadora

La calculadora flotante ahora lleva abajo un botón verde **"Usar en Pz"**: el número de la pantalla (ya sea el resultado de 8 × 5 = 40 o lo que se haya tecleado) se manda directo al campo **Pz sueltas** de la fruta seleccionada en la pestaña Existencias, y la calculadora se cierra. Si estaba en Fill Rate, cambia solo a Existencias para que se vea dónde quedó el número. Si la operación quedó a medias (8 × 5 sin =), se resuelve sola antes de mandarla; los decimales se redondean (7 ÷ 2 = 4) y un error (división entre 0) o un negativo no se mandan.

## v3.9 — Chip verde: fruta ya anotada hoy

En la pestaña Existencias, los chips de frutas bajo el selector ahora se ponen **en verde (con ✓)** cuando esa fruta ya está anotada en la lista del día: así se ve de un vistazo cuáles ya anotó y cuáles faltan. Si la fruta está seleccionada y ya guardada, el chip sigue verde con borde blanco. Al borrarla de la lista del día o al limpiar el día, el chip vuelve a su color normal. Solo cuenta la lista del día (se vacía con "Limpiar día").

## v3.8 — Gallo dorado nuevo en la calculadora

Carlos mandó una ilustración de un gallo dorado sobre fondo negro y pidió dos cosas: que se vea el gallo a través de los botones de la calculadora, y que ese mismo gallo sea el icono de la bolita flotante.

- **Fondo de la calculadora:** el gallo dorado nuevo, grande y centrado en el panel. El fondo negro de la imagen se volvió transparente (el negro era negro puro, así que el dorado quedó limpio), y va embebido en base64 en `gallo-dorado.js` (126 KB de PNG, como el canto en `gallo-crow.js`), sin subir ningún binario al repo. Ya no se usa la marca de agua del gallo negro del splash.
- **Botones más transparentes:** los botones de la calculadora ahora son semitransparentes (`rgba(255,255,255,.16)`, borde `rgba(255,255,255,.38)`), para que el gallo se vea a través de ellos y entre ellos. Los dígitos siguen leyéndose porque llevan sombra negra y la pantalla del resultado lleva fondo casi sólido. El botón `=` lleva dorado semitransparente (`rgba(143,102,0,.55)`).
- **Icono de la bolita:** la bolita flotante ya no es el emoji 🧮 — es el mismo gallo dorado sobre fondo negro, en el círculo de 58 px, así se reconoce a simple vista.

Lo demás no cambia: solo las 4 operaciones, C, ⌫ y la ✕ para cerrar; al cerrar, la tabla escaneada queda intacta.

## v3.7 — Calculadora flotante

**Nota sobre el número:** una segunda opinión mandó aparte un ZIP también llamado "v3.7" para mejorar el escaneo, pero esa versión **no se subió** (medida en el navegador salió peor que la v3.6: 33 de 55 renglones bien contra 42, con 6 errores en silencio) y quedó guardada aparte como `existencias-frutas-v3-7-recibida.zip`. Esta v3.7, la que sí va en vivo, es la de la calculadora.

Cuando ya le agarró a una tarima, el gallo necesita calcular cuántas piezas trae: filas por camas. Para que no salga de la app, ahora hay una **bolita flotante dorada 🧮** abajo a la derecha, siempre visible en las dos pestañas (Existencias y Fill Rate). Está arriba de la bolita del micrófono (🎤) para que no tape nada, y el final de la página tiene más espacio para que al bajar hasta abajo no tape los botones de Listo / Agregar otra hoja.

Al picarle se abre una **calculadora básica**: pantalla grande con el resultado, botones 0–9, punto, +, −, ×, ÷, =, C (limpiar) y ⌫ (borrar el último dígito). Ej.: 8 × 5 = 40. Arriba a la derecha lleva una **✕ (tacha) para cerrar**. Al cerrar, la app queda como estaba: la tabla escaneada y las capturas no se pierden. Al volver a abrir empieza en 0.

Es una calculadora aparte del **teclado de revisión** (ese es solo para marcar filas OK / faltante / sobrante en la tabla de Fill Rate): nunca se abren las dos juntas, y no comparten nada. Funciona sin internet (JavaScript de la misma app, nada nuevo que descargar).

**Gallo dorado de fondo:** el panel de la calculadora lleva de fondo el mismo gallo negro del splash (`gallo-sprite.png`), teñido de dorado como marca de agua sutil detrás de los botones. Como el gallo es negro sobre transparente, no se tiñe con un filtro: el sprite se usa como máscara y detrás va el dorado `#8f6600`, así la forma del gallo queda en dorado sin tapar los números ni la pantalla (los botones y la pantalla van por encima con su propio fondo). Sencilla sigue siendo la regla: solo las 4 operaciones, la tacha y el gallo de fondo.
