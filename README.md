# Última Guardia: Terminal Cero

Prototipo original de supervivencia FPS en una estación de autobuses abandonada. Está hecho con HTML, CSS, JavaScript y Three.js 0.180.0. La librería de gráficos autocontenida está comprimida en vendor/three.module.js.gz y se descomprime localmente en memoria; el juego no carga nada desde internet.

## Iniciar

Requiere Node.js 18 o posterior. No hace falta ejecutar npm install para arrancar el prototipo ya que el servidor usa solo módulos incorporados de Node.

    npm start

Abre http://localhost:3000. Si el puerto está ocupado, usa PORT=3001 npm start.

En Windows, ejecuta Iniciar_Ultima_Guardia.bat para iniciar el servidor y abrir el juego automáticamente. La ventana minimizada del servidor se puede cerrar para detenerlo.

Para recompilar el bundle de Three.js, instala las dependencias de desarrollo mientras tengas internet y ejecuta npm run build:vendor. Esto no es necesario para jugar.

## Controles

- WASD: moverse.
- Ratón: mirar.
- Clic izquierdo: disparar.
- Shift: correr.
- E: comprar, abrir o interactuar.
- R: recargar.
- Esc: pausa.

## Estado actual

Primera entrega jugable con escena 3D geométrica original, menú principal, paneles de opciones y controles, niebla, ambiente sonoro sintetizado, movimiento FPS, disparo, enemigo básico, rondas, puntos, puertas, dos compras de armas, caja aleatoria y estación de mejora.

El arte usa geometría temporal. La versión actual no incluye modelos GLTF, animaciones de arte final, mapa de navegación, barricadas reparables, enemigos especiales ni el catálogo completo de 38 armas. Esos elementos quedan para las siguientes fases.

## Estructura

- src/main.js: escena, lógica de partida e interfaces.
- src/style.css: interfaz, menús y HUD.
- vendor/three.module.js.gz: copia comprimida local del motor 3D.
- tools/server.mjs: servidor local sin dependencias.

## Licencias

- Three.js 0.180.0: licencia MIT. Ver THREE-LICENSE.txt.
- Los demás elementos visuales y sonoros del prototipo se generan por código para este proyecto.
