---
name: cyberops-assets
description: Produce or integrate CyberOps music and sprite sheets, choose between ElevenLabs and local asset workflows, and verify the assets in the isometric game.
---

# Assets de CyberOps

El taller local usa las referencias de esta skill en **Crear sonidos** y **Crear GIF de portada**. Puedes ajustar las instrucciones en el repositorio y volver a generar desde el taller.

## Música y efectos

- Las pistas de ElevenLabs son instrumentales. Reutiliza los prompts de `src/audio-presets.js` para conservar los pares de calma y combate. Desde la raíz, `npm run assets:audio -- stage-1-calm stage-1-combat` muestra los archivos pendientes. Con `npm run dev:workshop -- --port 5182` activo y una solicitud autorizada de generación, añade `--generate`. El script conserva las pistas existentes. Usa `--all` para recorrer todo el catálogo.
- Las pistas generadas y su manifiesto quedan en `public/audio/generated/`. Comprueba las transiciones calma → bugs → mechas → jefe y las vueltas de combate con ambos canales activos. Los prompts orientan el pulso y la tonalidad. Comprueba el empalme escuchándolo.
- Para preparar alternativas generadas de misiles, EMP, alarma, pasos y consola, usa `npm run assets:sfx -- missile emp`. Añade `--generate` para guardar borradores en `audio-drafts/`. Escúchalos y recorta silencios antes de integrar muestras.
- Los sonidos de consola y los efectos espaciales cortos se definen en `src/sound-effects.js`. Mantén distinguibles la alerta de perímetro, el mensaje de investigación, los misiles y el EMP. Prueba la atenuación respecto de Rick y el límite de voces con varias unidades disparando.
- Carga `ELEVENLABS_API_KEY` solo desde el entorno local del generador. Los archivos `.env` y los borradores generados se excluyen de Git.

## Sprites

- El [prompt del oficial de seguridad](references/security-officer.txt) mantiene legible su retrato a 46 píxeles. El avatar aparece cuando la torre E acumula cinco segundos sin una reparación activa.

- Desde **Catálogo de assets**, usa **Usar como referencia** en una imagen original o custom. **Crear imagen** adjunta la referencia al prompt [de imágenes](references/image.txt) y permite descargar el PNG o guardarlo en el catálogo local. Desde **Editar**, se puede adjuntar una secuencia GIF o WebP al asset custom.

- Identifica primero el atlas, las celdas y las animaciones que consume `src/main.js`. Pide una forma completa por celda, márgenes, cámara isométrica, escala uniforme y una línea de apoyo común. Para una unidad orientable, especifica el orden de las ocho direcciones y la secuencia de acciones.
- Usa ImageGen o prueba el endpoint de imagen de ElevenLabs. ElevenLabs requiere Pro y permiso Image & Video o Flows. Guarda la descripción en un archivo de texto y revisa la solicitud con `npm run assets:sprite -- --name mi-asset --prompt /ruta/al/prompt.txt`. Con una solicitud autorizada de generación, añade `--generate`. Si el trabajo sigue pendiente, usa el ID devuelto con `--resume ID`.
- El PNG de ElevenLabs queda en `art-drafts/`. Verifica el alfa, las dimensiones, la ocupación de celdas y que el pivote no salte entre fotogramas. Corrige o descarta los problemas antes de mover el arte a `src/assets/`. Comprueba la animación en las ocho orientaciones o la estabilidad de la base si es una instalación.

## Portada animada generada con ElevenLabs

- Usa `npm run assets:sprite -- --name portada-loop --cover-loop` para revisar el prompt y la referencia. Añade `--generate` para enviar una sola solicitud a Image & Video. El preset pide doce fotogramas de Rick, el bug y la torre E en un atlas de 3 por 4.
- Antes de exportar, inspecciona el PNG del proveedor. Comprueba el registro de cámara y que las poses del cierre vuelvan a las del comienzo. Separa el atlas con `python scripts/assemble-cover-loop.py art-drafts/portada-loop.png art-drafts/portada-loop.gif`. Ajusta los límites con `--crop` si el modelo desplazó las celdas. Revisa el empalme en reproducción.
- Si la API devuelve `paid_plan_required`, informa el bloqueo. Cuando la cuenta permita imágenes en ElevenCreative, usa el [mismo prompt](references/cover-loop.txt) y la portada original, descarga el PNG y retoma en el ensamblado. Identifica el GIF como material de ElevenLabs solo si usaste imágenes que entregó el proveedor.
