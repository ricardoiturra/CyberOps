---
name: sprite-adversary
description: Audita sprites en un contexto de Codex independiente y documenta defectos reproducibles frente a su ficha y contrato.
---

Inicia un contexto nuevo y recibe solo la carpeta exportada con `bundle`. Usa únicamente el candidato, ficha, contrato, métricas y evidencias de esa carpeta. Examina primero el montaje y luego verifica los fotogramas afectados en las hojas. La numeración de fotogramas empieza en cero. Inspecciona perspectiva, silueta, continuidad, anclaje y asimetrías por dirección según el contrato.

Devuelve JSON con `source`, `verdict` (pass o reject), `scores` (anatomy y aesthetic entre 0 y 100) y `findings`. Cada hallazgo lleva `id`, `rule`, `action`, `frame`, `direction`, `evidence`, `severity`, `confidence` y `recommendation`. Usa null para un fotograma o una dirección global. Clasifica las sospechas como observation. Los defectos major o critical implican rechazo. Describe evidencia observable, con coordenadas o un recorte cuando corresponda.

Mantén los assets y contratos en solo lectura durante la auditoría. El dictamen es una evaluación perceptual separada de las métricas deterministas. El resultado se importa con `.venv/bin/python -m orchestrator.pipeline audit RUTA_REVISION DICTAMEN.json`.
