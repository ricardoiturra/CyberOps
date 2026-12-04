# Generador de sprites de CyberOps

Pipeline local de CyberOps. Usa fichas textuales propias y un backend procedural. Las hojas originales viven en `../src/assets/` y se consultan en el simulador integrado. Las revisiones del pipeline viven en `artifacts/`.

## Ejecutar

Desde esta carpeta:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
ollama list
.venv/bin/python -m orchestrator.pipeline models
.venv/bin/python -m orchestrator.pipeline generate mi-constructor --seed 3
.venv/bin/python -m orchestrator.pipeline bundle artifacts/candidates/mi-constructor/r0
.venv/bin/python simulation-room/server.py --port 4181
```

Abre [la sala de QA](http://127.0.0.1:4181/). El paquete ciego se guarda bajo `artifacts/blind`. Usa `sprite-adversary` en un contexto nuevo, importa el JSON con `audit RUTA_REVISION DICTAMEN.json` y reevalúa con `repair RUTA_REVISION` si procede. La UI registra aprobación, rechazo o solicitud de corrección. Tras una aprobación humana, `promote RUTA_REVISION` comprueba hashes y copia la revisión a `artifacts/approved`.

Usa `OLLAMA_HOST` (por defecto `http://localhost:11434`), `OLLAMA_MODEL` y `OLLAMA_TIMEOUT` para configurar Ollama. El modelo se descubre y se comprueba antes de solicitar inferencia. El modelo verificado aquí, `deepseek-r1:1.5b`, anuncia completion, thinking y tools. Se ejecutó inferencia de texto con salida JSON. La capacidad tools fue declarada por Ollama, sin prueba de invocación de herramientas en este flujo. El inventario local también incluye Qwen 3.5 4B, con visión anunciada. El pipeline no usa sus capacidades ni llama a un servicio externo para generar gráficos.

## Componentes

| Componente | Uso |
| --- | --- |
| `technical-specs`, `contracts` | Ficha textual, cuadrícula, fases obligatorias y control por acción y clase |
| `providers/ollama.py`, `orchestrator/director.py` | Plan textual JSON, tiempos, tokens disponibles y capacidades del modelo |
| `providers/procedural.py` | Render PNG reproducible desde un plan validado. Sustituible con `--backend` |
| `validators/opencv.py` | Bounding boxes, centroide, alfa, áreas, IoU, flujo, variación cromática, duplicados, cierre y evidencias |
| `orchestrator/pipeline.py` | Historial de revisiones, normalización PNG, aislamiento del auditor, cuarentena y promoción por aprobación |
| `simulation-room` | Reproducción, giro entre vistas, velocidad, pausa, avance, escenarios de acción mediante transiciones, comparación, pivotes y decisión |
| `tests`, `reports` | Pruebas y evidencias del experimento, separadas de los assets publicables |

El backend implementa `render(spec, plan, action, row, frame, count)` y devuelve una imagen Pillow RGBA del tamaño de celda. Cambiar backend no exige reescribir la skill. Las clases alternativas tienen contratos iniciales, pero el arte de este backend está diseñado específicamente para el constructor.

## Límites y mejoras

- El punto de anclaje nominal se verifica contra el manifiesto. Las huellas y centroides son aproximaciones medibles, no una confirmación semántica de la pisada.
- Los umbrales son iniciales y dependen de acción y contrato. Las puntuaciones de OpenCV son heurísticas. Las de anatomía y estética las añade el dictamen visual.
- La sala gira entre ocho vistas de sprites 2D y prueba secuencias de acciones. La prueba de combate, daño y construcción en este prototipo consiste en reproducir estados y sus transiciones. Se puede conectar un controlador de juego para simular impactos, objetivos y colisiones.
- La reparación dirigida puede regenerar las filas afectadas, con un límite de tres revisiones. Si el backend no tiene una corrección aplicable, la revisión va a cuarentena. Los cambios de arte complejos requieren ampliar el backend.
- Las pruebas sintéticas son pequeñas. Comparar más familias, paletas, estilos, fallos mixtos y varios evaluadores por brazo es necesario antes de generalizar las tasas.
- La auditoría DeepSeek funciona con descriptores numéricos porque el modelo instalado carece de visión. La comparación con Codex no aísla el efecto del modelo del tipo de evidencia.
- Una futura integración puede añadir un backend gráfico local, edición por fotograma, versionado de esquemas y adaptadores de exportación al motor del juego.

## Pruebas

```sh
.venv/bin/python -m unittest discover -s tests -q
.venv/bin/python -m tests.benchmark --output reports/benchmark.json
.venv/bin/python -m orchestrator.pipeline report reports/resultados.csv
```

La prueba de promoción usa una carpeta temporal y una decisión humana simulada, etiquetada como prueba. Para ver qué ocurrió con los candidatos reales, consulta `reports/informe.md`.
