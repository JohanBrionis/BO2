# Ruta de desarrollo — Última Guardia

Objetivo: un FPS de supervivencia 3D para navegador, instalable como PWA y con caché offline opcional. El primer mapa es una arena compacta basada en el patio y la sala del Bus Depot de TranZit, sin autobús, con una grieta de lava. El arte del juego se crea para este proyecto, no se extrae de BO2.

## Fase 0 — Base local y flujo de partida (completada)

- Inicio desde `Iniciar_Ultima_Guardia.bat` sin instalar Node ni permisos de administrador.
- Three.js empaquetado en el proyecto; el servidor local entrega HTML, módulos y recursos con sus tipos MIME.
- Menú principal, opciones, controles, créditos, pausa, reinicio y derrota.
- Estado de partida, rondas, puntos, salud, munición, compras, caja aleatoria y mejora.

## Fase 1 — Arena legible y controles FPS (en curso)

- Mantener despejadas las rutas entre el patio, la sala de espera y el cráter de lava; ubicar compras en laterales accesibles.
- Colisiones con posición de mundo correcta, movimiento sin atascarse en esquinas y campo de navegación para los enemigos.
- Teclado y ratón con sprint, apuntado al usar clic derecho, recarga, interacción y selección de armas por 1–4.
- Niebla naranja cálida, iluminación de lava, ceniza y bruma ambiental.
- Comprobar el flujo de menú/pausa y la partida en un navegador con WebGL habilitado.

## Fase 2 — Arte y lectura de combate (en curso)

- Texturas originales locales para asfalto, concreto y metal oxidado.
- Ilustración original para el menú, señalética del mapa y sprites locales de niebla, polvo, brasas e impacto.
- Rig jerárquico del zombi con pelvis, columna, pecho, cabeza, brazos, antebrazos, muslos y tibias; ciclos de marcha y embestida.
- Primer modelo de arma en primera persona: M1911 de baja poligonización, modelada con geometría propia y sin extraer recursos de BO2.
- Animaciones de balanceo, retroceso, fogonazo, recarga, apuntado y FOV; feedback de impacto, daño, puntuación y cambio de ronda.
- HUD con puntos y munición en la esquina derecha, ronda roja abajo a la izquierda y lectura adaptable a pantalla táctil.
- Añadir más elementos de estación que sirvan como referencias visuales sin bloquear las rutas.

## Fase 3 — Sistemas de supervivencia

- Balancear daño, cadencia, munición y economía con partidas observadas en varias rondas.
- Completar arsenal original por categorías, con modelos, sonidos y valores de juego propios.
- Mejorar caja aleatoria, drops, barricadas y tipos de enemigo de forma incremental.
- Persistencia local de ajustes y récord; asegurar reinicio completo del estado de la partida.

## Fase 4 — Optimización y plataformas

- Medir rendimiento y memoria; reducir resolución dinámica si hace falta.
- Controles táctiles tipo FPS, interfaz adaptable, PWA instalable y perfil de calidad baja para móvil.
- Empaquetado opcional para escritorio y guía de distribución del proyecto offline.

## Criterio para cerrar cada fase

La fase se cierra al verificar sus rutas principales en navegador local, comprobar que los recursos se cargan desde archivos incluidos y resolver los bloqueos que impidan avanzar o combatir. Las cifras de armas y el contenido se amplían después de que el circuito base sea consistente.
