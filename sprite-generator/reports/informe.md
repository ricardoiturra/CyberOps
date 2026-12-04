# Prueba de concepto del pipeline de sprites

## Qué se implementó y por qué

DeepSeek dirige el diseño mediante JSON. Un backend procedural separado traduce la ficha y el plan a PNG, de modo que el modelo de texto puede participar sin recibir imágenes originales ni ejecutar código gráfico arbitrario. OpenCV mide el resultado después de normalizarlo, Codex evalúa defectos visuales en un contexto ciego y la sala de QA permite decidir sobre una revisión concreta. La promoción exige una decisión humana registrada y comprueba los hashes.

La rama experimental pertenece a un repositorio independiente. Los planes, hojas, revisiones, manifiestos, evidencias, dictámenes y eventos se conservaron bajo `artifacts/`. El [CSV de revisiones](resultados.csv) contiene el estado y los recuentos técnicos por revisión.

## Qué ocurrió

- Ollama respondió tres fichas JSON reales con `deepseek-r1:1.5b`. Los tiempos fueron 7,184 s, 6,874 s y 6,208 s. La tercera inferencia registró 275 tokens de entrada y 684 de salida.
- El primer lote, A y B, generó ocho acciones, ocho direcciones y ocho fotogramas por dirección. OpenCV detectó un recorte en la destrucción y un fotograma que se retiró deliberadamente en B. Las reparaciones se dirigieron a las filas afectadas. Se preservó cada revisión.
- Los auditores ciegos encontraron animaciones idénticas que representaban fases distintas, problemas de lectura desde N y discontinuidades entre acciones. A y B agotaron el límite de tres correcciones y quedaron en cuarentena.
- Para C se mejoró el diseño del actuador visible desde N a través de las fases de construcción y se generó otro plan con DeepSeek. OpenCV registró cero hallazgos críticos o mayores. Se midieron por separado 40 empalmes y se guardaron en [constructor-c-empalmes.json](constructor-c-empalmes.json). En r0 Codex aún rechazó la interrupción por ser demasiado parecida al final controlado. La corrección r1 añadió un retroceso y un destello de alarma. La [auditoría independiente de r1](dictamen-constructor-c-r1.json) aprobó su paso a revisión humana. La legibilidad de la pose final de destrucción quedó como observación.
- La puerta de promoción fue probada con datos temporales. Rechazó la promoción temprana y rechazó un PNG alterado después de la aprobación. Ningún candidato real fue promovido a producción en esta ejecución.

## Benchmark ciego de defectos

Nueve casos tenían defectos introducidos y dos eran válidos, incluido un impacto legítimo. Las mismas hojas originales se usaron en los cuatro brazos, con distintos canales de evidencia según cada configuración. Los tiempos B y D son estimaciones de los auditores, y el tiempo A corresponde a una solicitud por lotes amortizada por caso.

| Configuración | Detectados | Falsos positivos | Falsos negativos | Precisión | Recall | Tiempo medio |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A. DeepSeek auditor con descriptores ciegos de Pillow/NumPy | 3/9 | 1 | 6 | 75% | 33,3% | 0,80 s |
| B. Codex visual en contexto independiente | 9/9 | 0 | 0 | 100% | 100% | 10,27 s aprox. |
| C. OpenCV | 8/9 | 0 | 1 | 100% | 88,9% | 0,08 s |
| D. OpenCV y Codex visual en otro contexto | 9/9 | 0 | 0 | 100% | 100% | 7,26 s aprox. |

OpenCV midió un cambio cromático de 29,315 unidades sin marcarlo. El auditor D lo confirmó inspeccionando la hoja. B y D acertaron por igual en esta tanda. Los tiempos estimados por diferentes auditores no demuestran por sí solos una ventaja de velocidad. El modelo A carece de visión y recibió descriptores, por lo que el experimento compara sistemas completos y no aísla el efecto del modelo.

Las tasas de aprobación y rechazo incorrectos, así como los casos concretos, están en [benchmark.json](benchmark.json). Se puede recomputar con `.venv/bin/python -m tests.benchmark --predictions reports/dictamenes-experimento.json`.

## Límites y siguientes mejoras

El backend gráfico cubre el insecto constructor. Hay contratos extensibles para otras clases. Las correcciones procedurales requieren implementar una transformación si el backend todavía no la sabe realizar. La sala comprueba secuencias de acciones 2D, comparación y poses. La reparación o el combate con reglas físicas, objetivos y colisiones quedan como integraciones por desarrollar.

La siguiente calibración debería añadir conjuntos de calidad y complejidad diferentes, más revisiones independientes por brazo, y umbrales de cambio cromático condicionados por acción. Para evitar confundir saltos legítimos con defectos, conviene añadir anotaciones explícitas de fase y anclajes de apoyo cuando el arte lo permita.
