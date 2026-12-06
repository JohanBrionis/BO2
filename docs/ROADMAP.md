# Estado de Terminal Cero

La versión actual ofrece una partida de supervivencia en solitario en una estación con un patio, un andén vacío y una sala de espera. El objetivo es superar la propia marca de rondas. La grieta central daña por exposición y puede prender a los infectados que la cruzan.

| Área | Lo que se puede jugar |
| --- | --- |
| Progresión | Tres dificultades, oleadas, descanso entre rondas, puntuación por impacto y baja, bonificación de oleada, suministros de munición y doble puntuación. |
| Economía | Dos armeros, munición, dos pasos de pago, caja de 950 con apertura y premio 3D recogible, dos espacios de inventario y taller de refuerzo. |
| Ventajas | Vigor suma 60 de salud máxima. Pulso acorta un 33 % la recarga. Brisa aumenta un 18 % la carrera. Retorno te devuelve al patio con tres segundos de protección y consume todas tus ventajas. |
| Ventana oeste | Los infectados de esa entrada arrancan cuatro tablones. Se pueden reponer uno por interacción. Las primeras seis reparaciones de cada oleada dan 10 puntos cada una. |
| Horda | Un campo de navegación compartido respeta puertas y colisiones. La horda anuncia golpes, persigue, rodea, retrocede al recibir ciertos impactos y cae. Desde la ronda 3 hay corredores y desde la 4 hay infectados más resistentes. |
| Modelos y sonido | 38 armas con geometrías distintas, manos animadas, máquinas con rótulo propio, infectados con rostro y uniforme, sangre regulable. Sonidos espaciales del edificio, enemigos y equipo. |
| Móvil | Joystick analógico, dos zonas de disparo, giro al arrastrar el gatillo derecho, botones con un 60 % de transparencia, menú adaptable, instalación web y opciones de cámara y efectos. |
| Guardado | Al completar una ronda se conserva un punto de continuación local con las armas, munición, saldo, puertas, tablones y ventajas. La derrota lo cierra. El récord se conserva por dificultad. |
| Gráficos | Niebla por zona, superficies fotografiadas, iluminación y sombras según el perfil, geometría estática agrupada, dos niveles de detalle para la horda, presupuesto de efectos y resolución adaptativa. |

## Cómo verificar una versión

Ejecuta `node --test tools/tests/*.test.mjs` para comprobar la simulación. Las pruebas cubren movimiento, puertas, ataques, lava, remontar una partida, recompensas, caja, bebidas, barricadas y los 38 modelos de arma en sus dos niveles de daño.

Para comparar teléfonos, abre `tools/benchmark.html` desde el mismo servidor. La prueba corta dura 18 segundos. La de 15 minutos permite ver el comportamiento con el dispositivo caliente. Incluye inicio de ronda, patio con 16 infectados y sala interior. Anota el perfil, la resolución, los FPS medianos y el percentil 95 del tiempo por cuadro. En partida el contador muestra los FPS y el modo F3 o `?debug=1` añade los tiempos, la posición y el coste de render.

La referencia de producción para Android de entrada es 30 FPS de mediana y un percentil 95 de hasta 50 ms. Quedan por validar sesiones sostenidas en Android e iOS físicos y el iniciador en un Windows sin privilegios. Las pruebas de Chromium con emulación táctil se ejecutan aparte de esas comprobaciones.
