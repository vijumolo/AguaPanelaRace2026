# Aquapanela Race 2026 - Traspaso a Necia (publicacion)

## Estado
- App terminada, revisada y **con VoBo del propietario** (aprobado el 30 de noviembre de 2026).
- 30 de noviembre de 2026: enviada a Necia (agente publicador de Vercel) para publicar y devolver el enlace definitivo.
- Carpeta entregada: `C:\\Users\\dell\\OpenBot\\Shared\\aguapanela-race-2026`

## Que contiene la app
App estatica pura, sin build ni dependencias. 17 archivos, 1.2 MB.

- `index.html` - shell y textos en espanol
- `assets/app.js` - filtros, busqueda, ficha de deportista, diplomas, hash routing
- `assets/styles.css` - estilos responsivos y reglas de impresion
- `assets/data.js` - dataset unificado (440 resultados, 405 deportistas, 19 categorias)
- `assets/diplomas/` - fondos y logos originales extraidos de los PDF de TCT
- `assets/fonts/` - Barlow, Inter, Cormorant Garamond y Tahoma (subset del PDF de diplomas)

## Datos de origen
- `...\\Aguapanela Race 2026\\Eventos\\MTB\\LLEGADA MTB.pdf` y `DIPLOMAS MTB.pdf`
- `...\\Aguapanela Race 2026\\Eventos\\TRIAL Running\\LLEGADA RUNNING.pdf` y `DIPLOMAS RUNNING.pdf`
- C.R.I. (dia 28): https://aguapanelaracecri.vercel.app/ (la carpeta CRI en el trabajo venia vacia)

## Decisiones ya aplicadas (no cambiar sin consultar)
- El C.R.I. del 28 de noviembre **no emitio diploma**. La app no muestra boton de diploma en esas filas y lo indica en la ficha. No crear diplomas virtuales de C.R.I.
- Los diplomas reproducen los PDF oficiales de TCT: fondos, logos y tipografia Tahoma extraidos de esos PDF, con las posiciones y tiempos exactos de las 403 paginas (191 MTB + 212 Trail). Donde el PDF original deja un campo vacio, el diploma tambien queda vacio.
- Formato de impresion: Carta (Letter) horizontal, una sola pagina. No cambiar a A4.
- El unico MTB sin diploma oficial es el dorsal 9 (Andrea Leon), igual que en el PDF de TCT.
- "RodrigoRigoberto Alvarez" y "Rodrigo Rigoberto Alvarez" se unieron en un solo deportista.
- La marca TCT / Cunditraviesias Latam en la web es tipografica (no habia logo oficial suelto para la web); los diplomas si usan los logos originales.

## Comprobaciones hechas antes de publicar
- 440 resultados / 405 deportistas, sin duplicados de dorsal.
- 180 MTB + 208 Trail + 36 C.R.I. = 440.
- 403 de 404 con diploma enlazado desde el PDF (falta solo el dorsal 9, que no tiene diploma oficial).
- Filtros, busqueda, limpiar filtros, paginacion y ficha funcionando.
- Impresion: una sola pagina Carta, con fondo y logos.
- Movil 390 px: layout correcto y boton de lupa para leer el diploma.
- Codificacion UTF-8 correcta en toda la app, sin caracteres corruptos.

## Pendiente
Esperar el enlace definitivo de Necia y verificar en la URL publica la portada, los filtros, una ficha, un diploma de MTB, uno de Trail y la impresion.
