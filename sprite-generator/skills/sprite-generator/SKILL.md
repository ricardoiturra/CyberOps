---
name: sprite-generator
description: Genera candidatos de sprites multidireccionales con fichas técnicas, DeepSeek local en Ollama y un backend gráfico reemplazable.
---

Usa el pipeline en `~/Desktop/SpritePipeline`. Verifica los modelos con `.venv/bin/python -m orchestrator.pipeline models`. El selector busca un modelo con completion y nombre DeepSeek. `OLLAMA_HOST`, `OLLAMA_MODEL` y `OLLAMA_TIMEOUT` permiten configurar la API. Confirma las capacidades anunciadas antes de enviar imágenes o herramientas. DeepSeek R1 en este entorno devuelve el plan JSON y el backend procedural dibuja los PNG.

Escribe fichas independientes de referencias visuales de terceros, con clase, cell, pivot, directions y restricciones. Consulta `contracts/classes.json`. Ejecuta `.venv/bin/python -m orchestrator.pipeline generate ID --spec FICHA`. El backend se sustituye con `--backend modulo` y debe implementar `render(spec, plan, action, row, frame, count)`. El proceso registra el plan, métricas y hashes junto a las revisiones.

Exporta los candidatos que pasen OpenCV con `bundle RUTA_REVISION`. Entrega al auditor únicamente su carpeta ciega. Compara regresiones en `comparison.json`. Usa `repair RUTA_REVISION` para regenerar las vistas afectadas si el backend admite el hallazgo. La sala de QA debe presentar las revisiones aptas para decisión humana. La promoción exige aprobación humana previa y es una operación explícita.

## Actualizar un personaje con una referencia

Si el usuario entrega una nueva referencia para un personaje existente, aplícala a todas sus apariciones activas. Inventaría las acciones, direcciones, variantes, retratos, vistas previas, GIF y catálogos que lo muestran. Usa los fotogramas suministrados donde correspondan y rehace las acciones ausentes con la misma silueta, perspectiva, materiales y paleta. Conserva los contratos de cada acción y el nombre indicado. Archiva las versiones anteriores para comparación y actualiza el manifiesto y la galería a las versiones nuevas.

Verifica la cuadrícula y el orden de vistas de la referencia, revisa empalmes y comprueba cada acción en el visor. Indica qué acciones se importaron y cuáles se adaptaron de la referencia.
