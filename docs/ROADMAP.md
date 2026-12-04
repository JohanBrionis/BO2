# Estado de Terminal Cero frente al prompt inicial

La primera entrega es una arena original de supervivencia en solitario. Se puede recorrer el patio, entrar a la sala de espera y abrir pasos laterales que cambian las rutas de la horda. El mapa tiene una grieta de lava y un andén vacío.

| Fase del prompt | Estado antes de esta revisión | Resultado de esta revisión |
| --- | --- | --- |
| 0. Diseño técnico | La escena, la lógica y la interfaz vivían en el mismo archivo. | Simulación independiente del render. Datos de arena, arsenal y balance separados. |
| 1. Motor y escena | El avance de la partida dependía del ritmo de renderizado y los disparos recorrían todas las mallas. | Simulación de 60 pasos por segundo, movimiento con aceleración y rayos de colisión con volúmenes simples. Cámara interpolada, FOV animado, captura del ratón y aviso de WebGL 2. |
| 2. Arena | Estación y patio con lava. Existía código para puertas que el mapa no usaba. | Dos pasos interiores de pago, ruta central libre, coberturas y señalización. Mismos volúmenes para colisión y navegación. Aparición separada y fuera de vista cuando es posible. |
| 3. Supervivencia | Rondas y puntos básicos, daño instantáneo y un temporizador compartido. | Anticipación del golpe, colisión de línea de visión, daño de lava creciente, breve protección tras un golpe, regeneración y récord local con ronda, puntos y bajas. |
| 4. Menús e interfaz | Menú adaptable y HUD con FPS. | Menús y HUD adaptables, pausa que detiene el juego, confirmaciones, controles consultables, dificultad, sensibilidad, inversión vertical y ajustes por canal de audio. |
| 5. Economía y armas | Cinco configuraciones y caja instantánea. | 38 armas jugables en la caja, siete familias de modelos, modos semiautomático y automático, munición con límite, inventario de dos armas y refuerzo por arma. Caja con revelado, recogida, plazo y enfriamiento. |
| 6. IA y balance | Enemigos con giro hacia el jugador y ataques por distancia. | Campo de distancias compartido, separación de la horda, rodeos, aparición, preparación, golpe, recuperación, aturdimiento y caída. Tres dificultades, bonus de ronda y suministros de campo. |
| 7. Arte y ambiente | Mallas por piezas, materiales básicos y dos tonos de fondo. | Zombi riggeado con tres variantes visuales, animaciones por estado, siete siluetas de armas, recarga y apuntado animados. Materiales con relieve en Alta, sombras estáticas, luces locales, niebla por zona, brasas y audio espacial por eventos. |
| 8. Optimización y entrega | Resolución adaptable, instalador PWA e iniciador BAT. | Límite de píxeles por perfil, reducción automática, enemigos instanciados, geometría estática agrupada, reutilización de partículas y carga del motor al iniciar. El menú y la pausa detienen el render 3D. |

## Decisiones de la primera arena

- **Dificultad.** Normal empieza con seis zombis de 68 de salud. Un disparo cercano a la cabeza con la Ferro 8 puede eliminar a uno en la primera ronda. Dos impactos al cuerpo alcanzan si el zombi está cerca. La dificultad sube en cantidad, salud, velocidad y daño con límites. El inicio de ronda y el descanso aparecen en el HUD.
- **Economía.** Empiezas con 500 puntos. Hay un armero con Paso 16 por 500, otro con Dupla 2 por 450 y un dispensador de munición cerca del inicio. Los pasos cuestan 400 cada uno. La caja cuesta 950 y evita sortear lo que ya llevas. Si ya llevas dos armas, una compra o recogida sustituye el arma equipada. Si un premio caduca, la caja devuelve el saldo. El banco cuesta 3.250 y el refuerzo dura hasta que termine la partida.
- **Suministros.** Los zombis pueden dejar una baliza de reserva o un bono de guardia temporal. La primera repone las reservas de las armas que ya llevas. El segundo duplica puntos de combate durante 19 segundos. Hay un límite de un suministro en el suelo y la lava se excluye como lugar de aparición.
- **Presentación.** El menú usa una ilustración local estática. Durante la partida, la visibilidad y el color de la niebla se ajustan entre patio y sala. El perfil Rendimiento agrupa las siluetas, limita partículas y mantiene un presupuesto bajo de píxeles. Alta añade materiales con más detalle, luces y haces ambientales.
- **Datos y arte.** Las 38 configuraciones tienen nombre, estadísticas, mejora, reglas de caja y presentación por familia. Los modelos riggeados y los sonidos sintéticos procedurales son los recursos de esta fase. Hay siete familias, dos poses principales de manos y colores por variante. Todavía faltan modelos y clips únicos para cada arma.

## Qué falta

- Afinar animación de manos, transiciones y audio de cada familia mediante más sesiones de juego. Sustituir gradualmente el arte procedural donde se necesiten modelos con mayor detalle y clips diseñados a mano.
- Hacer pruebas de rendimiento sostenido y temperatura en teléfonos Android e iOS físicos de gama baja.
- Considerar barricadas reparables, otros tipos de zombi y más atrezzo una vez estabilizado el equilibrio de la arena. El lanzamiento local no requiere otro mapa ni un empaquetador de escritorio.
- Evaluar un fondo 3D animado de menú como opción de calidad cuando haya presupuesto de render.

## Verificación y diagnóstico

Las pruebas de lógica se ejecutan con `node --test tools/tests/session.test.mjs`. Para inspeccionar una partida, pulsa `F3` o abre la página con `?debug=1`. El diagnóstico muestra el presupuesto de render, los estados de IA y las marcas de colisión y aparición.
