# CyberOps

**Desafío de creación de un juego en 24 horas, asistido por IA.**

Los bugs quieren colarse en la infraestructura de Rick. Sus naves cambian de sector en cada incursión y dejan caer tropas para tomar las instalaciones del distrito. El tamaño de cada transporte se ajusta a la cantidad y la envergadura de sus pasajeros. Rick defiende la torre E Corp, el laboratorio, la fábrica y el resto de la red a como dé lugar. Para sobrevivir, necesita detectar cada incursión, responder antes de que alcance los edificios y recuperar el mando cuando una oleada rompa sus enlaces.

CyberOps es un juego de estrategia en tiempo real en un distrito isométrico. Su campaña de siete etapas pone a prueba el monitoreo, la defensa preventiva, la redundancia y la recuperación bajo presión.

![Portada de CyberOps con Rick frente a los bugs y la torre E Corp](docs/media/menu.png)

> [!TIP]
> **¿La campaña te está ganando? Suma recursos con `gift from the gods`.**
>
> Pulsa **Enter** durante la partida, escribe el comando y pulsa **Enter** de nuevo. Cada uso suma el presupuesto inicial a cada recurso (7.500 en campaña). Para reclutar un refuerzo, selecciona a Rick y pulsa **Contratar otro Rick** en Táctica, revisa su currículum y confirma. El acceso rápido de Rick selecciona a todos los que pueden recibir órdenes. Un pedido de arañas se reparte entre los Ricks seleccionados sin cambiar el total. Por ejemplo, 20 arañas entre tres Ricks se reparten en 7, 7 y 6.

## Tutorial de monitoreo

El investigador que diseñó la armadura de Rick enseña a curarse, reparar la torre y desplegar arañas de nanobots. La fábrica envía los drones. Tres drones forman un switch y dos switches forman un router para proteger el Anillo de Fuego. Durante la preparación, sigue la acción destacada. Las naves empiezan a llegar cuando la red está lista y confirmas la primera oleada. El presupuesto inicial cubre el montaje y deja recursos para tres drones de reemplazo. Después del tutorial se habilita el presupuesto de campaña para Armamento.

## Cómo resistir una oleada

| Capacidad | Qué tiene que pasar en el distrito |
| --- | --- |
| **Monitoreo** | Asigna drones a proteger la torre E y extiende la cobertura a las demás instalaciones críticas. Cuando completen su escaneo, detectarán incursiones en su sector. La red muestra contactos y enlaces en el mapa. |
| **Evaluación del daño** | Lee los escaques críticos. Verde indica monitoreo con vida completa. Amarillo señala daño, naranja marca menos del 50 % de vida y rojo menos del 25 %. Cuando los bugs cruzan por primera vez el cinturón de fuego, aparece una alerta. |
| **Coordinación de respuesta** | Fusiona tres drones cercanos en un switch. Fusiona dos switches para formar un router y guarécelo en E Corp. Cada switch coordina hasta diez drones. Una instalación monitoreada puede llamar hasta cinco drones y un megaescorpión en respuesta a un contacto, y pedir reparación a Rick o a una araña disponible. |
| **Defensa preventiva** | Prepara posiciones antes del desembarco. Construye torres de pulsos en los solares disponibles, usa metralletas contra bugs terrestres y coloca antiaéreas donde cubran las rutas de retirada de las naves. Los silos de E Corp amplían la defensa con misiles pesados. |
| **Redundancia** | Guarece routers en la torre E y switches en las demás instalaciones críticas. La torre admite cinco routers y cada instalación admite tres switches. Dos enlaces operativos por edificio permiten conservar el mando si se pierde uno y son el requisito para iniciar el asedio. |
| **Resiliencia** | Mantén patrulleros de reserva y talleres de refacciones. Los drones guarecidos cubren bajas. E Corp admite cinco drones en puestos de protección y hasta 25 en reserva. Tras investigar Carga kamikaze, las unidades con la orden Proteger detonan al morir. |
| **Logística e investigación** | Recolecta entre oleadas. Los chips y restos van al laboratorio, la energía al generador, la aleación y las tierras raras a la fábrica, y el mineral nuclear a la planta. Las arañas siguen hacia el siguiente depósito del mismo tipo al agotar el actual. Investiga mejoras con los chips y la tecnología recuperada. |
| **Recuperación** | Repara edificios dañados y restablece los enlaces caídos. Fusiona tres arañas para tener un reparador automático y cinco para desplegar un megaescorpión. Conserva arañas para reponer defensas y recoger los recursos de tus robots caídos. |

Durante el combate, la prioridad es que los bugs se encuentren con una patrulla antes de alcanzar una instalación crítica. Entre oleadas, revisa qué sectores perdieron cobertura, repara los edificios peor dañados y repón los enlaces antes de invertir en más potencia de fuego. Los drones en patrulla se regeneran lentamente. Rick puede curarse en la clínica o la torre y recargar su botella cuando está en la base de E Corp con la vida al máximo.

[Manual de órdenes, fusiones y campaña](docs/jugabilidad.md) · [Catálogo animado](docs/catalogo.md)

## Campaña

| Etapa | Objetivo |
| --- | --- |
| **1. Monitoreo** | Levanta la vigilancia y resiste diez oleadas. Tras la última nave, elimina a los hostiles que queden en el distrito. |
| **2. Armamento** | Procesa restos enemigos, investiga las defensas y derriba una nave durante su retirada. Las arañas construyen torretas. Para instalar silos, investiga el lanzamisiles e integra cinco arañas y tres drones en la torre E. |
| **3. Los tres mechas** | Derrota en orden a los mechas amarillo, naranja y rojo. El fuego normal agota sus escudos y los misiles infligen un 50 % más de daño al casco expuesto. El núcleo del mecha rojo permite investigar el EMP táctico de Rick. |
| **4. Redundancia** | Guarece dos routers operativos en E Corp y dos switches enlazados en cada una de las otras instalaciones críticas. |
| **5. Asedio** | Defiende el distrito durante otras diez oleadas mientras los tres mechas atacan juntos. Reemplaza las bajas y conserva red suficiente para coordinar la defensa. |
| **6. Restaurar monitoreo** | Las guarniciones empiezan vacías. Fusiona dos switches para formar un router y guarécelo en E Corp. Reactiva un switch conectado en cada instalación antes del límite de **4:00**. |
| **7. Jefe final** | Derrota a los tres subjefes pulpo araña. Luego vence a la larva y al escarabajo rinoceronte que emerge de su coraza. Cada disparo de Rick atrae al jefe durante cinco segundos. Cuando Rick deja de atraerlo, el jefe vuelve hacia la torre E salvo que esté persiguiendo a otro atacante. |

### Cuando cae el escudo

El EMP de los mechas puede destruir routers y un switch por instalación. Los robots que sobreviven pasan quince segundos reiniciando. Un segundo enlace mantiene el mando local, y un switch enlazado por otro router puede ayudar a recuperar la cobertura. El EMP del jefe final destruye también a las arañas y los drones que queden a su alcance. Mantén una reserva fuera de la zona del pulso.

El escarabajo embiste a los silos y antiaéreas que lo alcanzan y puede destruirlos de un golpe. Rick resiste sus ataques y puede dañar el casco expuesto con su propio cañón si las misileras caen.

## CyberOps en movimiento

![Vista panorámica de Rick defendiendo el distrito de E Corp](docs/media/batalla-panoramica.png)

### Amenazas y desembarco

![Un transporte pesado desembarca a los tres mechas pulpo araña junto a la torre E Corp](docs/media/desembarco-pulpo-arana.gif)

*El transporte pesado desembarca al trío de subjefes de la etapa final.* [Ver el desembarco de la larva en la campaña](docs/media/desembarco-cinematico.gif).

| Bugs escarabajo | Bugs mantis | Mecha rojo |
| --- | --- | --- |
| ![Bug escarabajo en ocho direcciones](docs/media/escarabajo-bug.gif) | ![Bug mantis en ocho direcciones](docs/media/mantis.gif) | ![Mecha rojo en movimiento y ataque](docs/media/mecha-rojo.gif) |

### Monitoreo y resiliencia

| Switch de monitoreo | Router aéreo | Dron de patrulla |
| --- | --- | --- |
| ![Switch en ocho direcciones](docs/media/switch.gif) | ![Router aéreo en ocho direcciones](docs/media/router.gif) | ![Dron de batalla en vuelo](docs/media/dron.gif) |
| Coordina la respuesta local. | Mantiene el enlace con E Corp. | Vigila el perímetro y sale a defenderlo. |

| Fábrica de drones | Taller de refacciones | Reparador |
| --- | --- | --- |
| ![La fábrica abre su compuerta para desplegar drones](docs/media/fabrica-drones.gif) | ![Taller de refacciones](docs/media/taller.gif) | ![Reparador en ocho direcciones](docs/media/reparador.gif) |
| Repone las bajas de patrullas. | Recupera robots dañados. | Acude a las instalaciones dañadas. |

### Fusiones en partida

| Drones a switch | Switches a router | Arañas a megaescorpión |
| --- | --- | --- |
| ![Fusión de tres drones en un switch](docs/media/fusion-switch.gif) | ![Fusión de dos switches en un router](docs/media/fusion-router.gif) | ![Fusión de cinco arañas en un megaescorpión](docs/media/fusion-escorpion.gif) |

### Infraestructura y defensa

| Torre E Corp | Centro de datos | Laboratorio |
| --- | --- | --- |
| ![Torre E Corp](docs/media/torre-ecorp.gif) | ![Centro de datos](docs/media/centro-datos.gif) | ![Laboratorio de investigación](docs/media/laboratorio.gif) |

| Misil de silo | Interceptor antiaéreo | EMP del jefe |
| --- | --- | --- |
| ![Misil pesado de E Corp](docs/media/misil-silo.gif) | ![Interceptación antiaérea](docs/media/misil-antiaereo.gif) | ![Demostración del pulso EMP](docs/media/emp-mecha.gif) |

<details>
<summary>Ver la metamorfosis y la embestida del jefe final</summary>

![La larva se encierra en la coraza y emerge como escarabajo rinoceronte](docs/media/metamorfosis-cinematica.gif)

![El escarabajo carga y destruye la torreta antiaérea que lo alcanzó](docs/media/embestida-cinematica.gif)

</details>

[Ver todas las capturas y el catálogo animado de armas, unidades y edificios](docs/catalogo.md)

## Jugar

```sh
npm install
npm run dev
```

Abre la dirección que imprime Vite. **Jugar campaña** inicia la historia. **Modo desarrollador** abre **Probar una etapa**, donde puedes elegir cualquiera de las siete etapas y configurar el presupuesto por recurso, la investigación, la vida de los enemigos y las unidades iniciales. Usa `npm run build` para generar la versión de producción.

La campaña guarda un punto de control local al comienzo de cada etapa. **Continuar campaña** restaura ese punto y **Resetear etapas** borra el progreso guardado.

- **Clic o arrastre** para seleccionar. **Clic derecho** para ordenar. **Doble clic** en una araña o dron para seleccionar las unidades visibles del mismo tipo.
- **WASD** o **arrastre con la rueda presionada** para mover la cámara. **Q y E** o **Mayús + rueda** para girar. **R** para volver a la vista inicial.
- **Enter** para la consola. Los iconos junto al retrato de Rick seleccionan tropas disponibles. El botón **?** junto a Órdenes abre la ayuda en partida.
- En pantallas táctiles, usa **Selección**, **Orden** y **Cámara**.

## Sonido y modo de desarrollo

Abre **Sonido** desde el menú principal o las herramientas de partida. El juego incluye música para la portada y el distrito. Cada etapa tiene una pista de calma y otra de combate. La música sube al llegar una incursión o mientras quedan hostiles activos y baja tras siete segundos de calma. El combate de bugs, los mechas y el jefe tienen temas y señales de entrada diferenciados. La primera brecha de cada etapa activa una alarma de perímetro. Las pistas base cubren los espacios para los que todavía no has generado música. El volumen de música, el de efectos y el silencio se recuerdan en este navegador. Los sonidos del distrito pierden volumen con la distancia a Rick. Los avisos y botones de consola se oyen como señales de interfaz.

Para generar reemplazos locales, guarda `ELEVENLABS_API_KEY` en un archivo `.env.local` o en el entorno de la terminal y ejecuta `npm run dev:workshop`. Entra a una etapa desde **Modo desarrollador** y abre **Sonido → Generar música · ElevenLabs**. Elige la etapa y la intensidad, ajusta la descripción y pulsa **Generar**. Los prompts proponen techno instrumental a 120 BPM, en re menor, con 12 compases de 4 tiempos y sin intro ni cierre para facilitar el bucle. La generación usa créditos de tu cuenta. Puedes escuchar el resultado desde el mismo panel.

El servidor local usa la clave y escribe las pistas en `public/audio/generated/`. Esa carpeta queda fuera de Git. La versión normal del juego reproduce los archivos disponibles sin llamar a ElevenLabs.

### Generar assets desde la terminal

- `npm run assets:audio -- --all` lista las pistas pendientes. Con el servidor local de audio en el puerto 5182, añade `--generate` para solicitar las faltantes. También puedes pasar identificadores de pista como `stage-1-calm stage-1-combat`.
- `npm run assets:sfx -- missile emp` lista los efectos seleccionados. Añade `--generate` para guardar candidatos en `audio-drafts/`.
- `npm run assets:sprite -- --name mi-asset --prompt /ruta/al/prompt.txt` muestra la solicitud para ElevenLabs Image & Video. Añade `--generate` para enviarla. Los borradores PNG quedan en `art-drafts/`.

El flujo de trabajo está en la [skill de assets](.agents/skills/cyberops-assets/SKILL.md).

### Taller del modo desarrollador

**Modo desarrollador** reúne la configuración de partidas de prueba, la creación de sonidos y los niveles vibecodeados. Los niveles especiales reutilizan el distrito y permiten generar oleadas, pasajeros y un enemigo personalizado. Los enemigos usan los sprites de escarabajo o mantis con vida, velocidad y daño propios. Puedes probar un enemigo en un nivel corto o pedirle al proveedor que incluya uno al crear un nivel.

Para activar la generación, ejecuta `npm run dev:workshop` y guarda las claves en `.env.audio.local`:

```dotenv
OPENROUTER_API_KEY=
DEEPSEEK_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
```

Configura la clave del proveedor de texto que quieras usar. ElevenLabs genera los efectos, transcribe el dictado y lee la respuesta. El identificador de voz es opcional. El micrófono graba hasta veinte segundos y deja el texto listo para editar antes de enviarlo al proveedor de niveles o enemigos. Los niveles y enemigos guardados viven en este navegador, separados de la campaña.

### Modo experimental

En **Modo desarrollador** puedes abrir la **Bóveda de claves** y guardar o desbloquear las credenciales con una clave maestra. La bóveda local se cifra con AES-256-GCM, se bloquea al reiniciar el servidor y queda excluida de Git. Si ya tienes claves en `.env.audio.local`, vuelve a introducirlas en la bóveda. Una vez creada, el servidor utiliza las claves de la bóveda mientras está desbloqueada.

En **Catálogo de assets** puedes filtrar los recursos originales y custom, y distinguir los que tienen referencias en el juego de los que quedaron en desuso. Los sprites con una secuencia documentada muestran su GIF. Para los assets custom puedes subir un archivo, editar su nombre, reemplazarlo, adjuntar una secuencia GIF o WebP, descargarlo o eliminarlo. Se guardan en IndexedDB en el navegador que usas para el taller. Desde **Usar como referencia**, una imagen original o custom pasa a **Crear imagen** como inspiración visual para ElevenLabs.

**Crear GIF de portada** usa la [skill de assets](.agents/skills/cyberops-assets/SKILL.md) para pedirle a ElevenLabs un atlas de 12 fotogramas con la portada original como referencia. El taller corta las celdas y muestra un GIF en bucle para revisar y descargar. Requiere acceso a Image & Video en ElevenLabs y Python 3 con Pillow. Si Pillow está en un entorno virtual, inicia el taller con `CYBEROPS_PYTHON=/ruta/al/entorno/bin/python npm run dev:workshop`.

Los prompts del taller viven en `.agents/skills/`. Las referencias de **cyberops-assets** guían la portada y los efectos. Las de [**cyberops-scenarios**](.agents/skills/cyberops-scenarios/SKILL.md) guían los niveles y enemigos. El servidor lee estas referencias al generar, por lo que puedes ajustar sus instrucciones en el repositorio y probarlas desde el modo desarrollador.

### Simulador de sprites

En **Modo desarrollador → Simulador de sprites**, elige una unidad, una acción y una de las ocho direcciones. Selecciona con clic izquierdo, mueve con clic derecho o con las flechas y arrastra el mapa manteniendo presionada la rueda. Pulsa **Ver acciones de la unidad** o acércate al cuadro para abrir una galería con las secuencias GIF de la dirección actual y enlaces a las hojas originales. El visor carga las hojas propias registradas en el juego y conserva sus tiempos por fotograma, su pivote y sus bucles.

### Generador y sala de QA de sprites

El [pipeline integrado](sprite-generator/README.md) conserva la generación por fichas, las revisiones, la validación OpenCV y las decisiones de QA. Desde la raíz, activa un entorno Python con las dependencias de `sprite-generator/requirements.txt` y ejecuta `npm run sprites:qa`. En **Modo desarrollador → Sala de QA de sprites** se abre la sala local. CyberOps conserva su bóveda de claves y el simulador usa su arte propio.
