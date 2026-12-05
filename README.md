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
