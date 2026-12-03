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

Prototipo 0.2: arena compacta alrededor de la terminal, el andén y el autobús; circuito central más despejado; colisión del autobús corregida; enemigos que buscan la ruta libre con un campo de navegación; movimiento FPS, sprint, apuntado con clic derecho, recarga y cambio de arma con 1–4. Incluye rondas, puntos, salud, compras, caja aleatoria y mejora.

La imagen del menú, las texturas de asfalto, concreto, metal y autobús, la señal de la terminal y los sprites de bruma, polvo e impactos se sirven desde `assets/`. No se cargan recursos de Internet. Los modelos de zombis y parte de la escenografía siguen siendo geometría de prototipo; animación de arte final, barricadas, enemigos especiales y el arsenal completo se trabajarán por fases. Consulta [docs/ROADMAP.md](docs/ROADMAP.md).

## Estructura

- src/main.js: escena, lógica de partida e interfaces.
- src/style.css: interfaz, menús y HUD.
- assets/images, assets/textures y assets/sprites: arte local original para menú y escena.
- vendor/three.module.js.gz: copia comprimida local del motor 3D.
- tools/server.mjs: servidor local sin dependencias.

## Licencias

- Three.js 0.180.0: licencia MIT. Ver THREE-LICENSE.txt.
- Los demás elementos visuales y sonoros del prototipo son originales para este proyecto.
