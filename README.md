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

## v3.5 — Todas las letras en un solo dorado + canto del gallo
- **Un solo dorado para todas las letras:** se quitó el segundo tono (`#7a5500`) que llevaba solo la palabra "gallo"; ahora **todas** las letras son `#8f6600`. Antes de aparecer, cada letra es invisible (`opacity:0`), nunca se ve en gris.
- **Canto del gallo al abrir:** al arrancar el splash suena un canto de gallo (kikirikí) de 2 s, a **volumen moderado (0.5)** — se escucha claro, sin ser estridente — y no se repite (una sola vez, sin loop). El sonido va embebido en la app (`gallo-crow.js`, base64), así que suena sin internet. **Límite del navegador:** los navegadores, sobre todo en el teléfono, suelen bloquear el audio con sonido hasta el primer toque; por eso la app lo intenta al abrir y, si lo bloquean, suena con el **primer toque** en cualquier parte (o al tocar el splash para saltarlo). Arriba a la derecha del splash hay un botón **🔊** para repetir el canto. Si el audio falla, la app abre normal.
- **Crédito del canto:** "Rooster crowing" de Filo gèn', Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Rooster_crowing.ogg), licencia **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0), recortado a 2.0 s. (La opción CC0 de SFXMint no se pudo descargar sin clave de API, por eso se usó esta grabación libre con atribución.)
