# Ruta de desarrollo — Última Guardia

Objetivo: un FPS de supervivencia 3D local, jugable sin Internet y construido con arte original. El primer mapa es una arena compacta inspirada en una terminal de carretera; no reutiliza modelos, música, nombres de armas ni mapas extraídos de otros juegos.

## Fase 0 — Base local y flujo de partida (completada)

- Inicio desde `Iniciar_Ultima_Guardia.bat` sin instalar Node ni permisos de administrador.
- Three.js empaquetado en el proyecto; el servidor local entrega HTML, módulos y recursos con sus tipos MIME.
- Menú principal, opciones, controles, créditos, pausa, reinicio y derrota.
- Estado de partida, rondas, puntos, salud, munición, compras, caja aleatoria y mejora.

## Fase 1 — Arena legible y controles FPS (en curso)

- Mantener despejado el circuito central entre patio, autobús y andén; ubicar compras en laterales accesibles.
- Colisiones con posición de mundo correcta, movimiento sin atascarse en esquinas y campo de navegación para los enemigos.
- Teclado y ratón con sprint, apuntado al usar clic derecho, recarga, interacción y selección de armas por 1–4.
- Niebla azul gris a una densidad que conserva siluetas, luces cálidas, charcos y bruma de suelo.
- Comprobar el flujo de menú/pausa y la partida en un navegador con WebGL habilitado.

## Fase 2 — Arte y lectura de combate (en curso)

- Texturas originales locales para asfalto, concreto, metal oxidado y pintura del autobús.
- Ilustración original para el menú, señalética del mapa y sprites locales de niebla, polvo, brasas e impacto.
- Rig jerárquico del zombi con pelvis, columna, pecho, cabeza, brazos, antebrazos, muslos y tibias; ciclos de marcha y embestida.
- Primer modelo de arma en primera persona: M1911 de baja poligonización, modelada con geometría propia y sin extraer recursos de BO2.
- Animaciones de balanceo, retroceso, fogonazo, recarga, apuntado y FOV; feedback de impacto, daño, puntuación y cambio de ronda.
- HUD inspirado por las referencias: puntos arriba a la derecha, ronda abajo a la izquierda y cargador/reserva abajo a la derecha.
- Añadir más elementos de estación que sirvan como referencias visuales sin bloquear las rutas.

## Fase 3 — Sistemas de supervivencia

- Balancear daño, cadencia, munición y economía con partidas observadas en varias rondas.
- Completar arsenal original por categorías, con modelos, sonidos y valores de juego propios.
- Mejorar caja aleatoria, drops, barricadas y tipos de enemigo de forma incremental.
- Persistencia local de ajustes y récord; asegurar reinicio completo del estado de la partida.

## Fase 4 — Optimización y plataformas

- Medir rendimiento y memoria; reducir resolución dinámica si hace falta.
- Controles táctiles, interfaz adaptable y perfil de calidad baja para móvil.
- Empaquetado opcional para escritorio y guía de distribución del proyecto offline.

## Criterio para cerrar cada fase

La fase se cierra al verificar sus rutas principales en navegador local, comprobar que los recursos se cargan desde archivos incluidos y resolver los bloqueos que impidan avanzar o combatir. Las cifras de armas y el contenido se amplían después de que el circuito base sea consistente.
