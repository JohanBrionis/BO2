# Última Guardia: Terminal Cero

Prototipo original de supervivencia FPS en una estación de autobuses abandonada. Está hecho con HTML, CSS, JavaScript y Three.js 0.180.0. La librería de gráficos autocontenida está comprimida en vendor/three.module.js.gz y se descomprime localmente en memoria; el juego no carga nada desde internet.

## Iniciar

En Windows no hace falta instalar Node.js ni ejecutar npm install. Windows PowerShell, incluido con Windows, sirve el juego en localhost; no requiere permisos de administrador.

    Iniciar_Ultima_Guardia.bat

El iniciador abre http://127.0.0.1:3000 en tu navegador. Cierra la ventana minimizada del servidor para detenerlo.

El navegador debe tener WebGL y aceleración por hardware habilitados para jugar en 3D. Si aparece el aviso de WebGL, activa “Usar aceleración por hardware cuando esté disponible” en Configuración > Sistema de Brave o Chrome y reinicia el navegador. Esto no requiere permisos de administrador.

Para desarrollo con Node.js, también se puede ejecutar npm start.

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
