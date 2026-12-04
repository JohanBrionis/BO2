# Última Guardia: Terminal Cero

Prototipo original de supervivencia FPS en el patio de una terminal de Green Run, con una grieta de lava atravesando el acceso. Está hecho con HTML, CSS, JavaScript y Three.js 0.180.0. La librería de gráficos autocontenida está comprimida en vendor/three.module.js.gz y se descomprime en memoria; el juego no descarga dependencias en ejecución.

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

### Móvil

Abre la página HTTPS en el teléfono y gíralo a horizontal. El joystick de la izquierda mueve al jugador; arrastrar la zona derecha gira la cámara. Los botones en pantalla disparan, apuntan, saltan, se agachan, recargan, interactúan, corren y cambian de arma. El menú incluye **Instalar en este dispositivo**: Chrome ofrece la instalación directa y Safari muestra los pasos para añadir el acceso a la pantalla de inicio. La app sigue cargándose desde el navegador.

El alojamiento HTTPS permite instalar el juego web como PWA. La primera carga requiere internet; después el service worker conserva el juego, el motor y el arte para que también pueda abrirse sin conexión. Para obtener cambios de una versión publicada, vuelve a cargar con internet.

## Publicar una versión estática

El proyecto no necesita un proceso de compilación: en Netlify selecciona el repositorio y usa directorio de publicación `.`; en Cloudflare Pages usa el preset **None**, comando de compilación vacío y directorio de salida `.`. Ambos son opciones de alojamiento gratuito con límites propios del proveedor. Todo el motor y el arte están guardados dentro del repositorio.

## Estado actual

Prototipo 0.4: patio y sala de espera de la estación, sin bus, con un corte hundido de lava y daño de exposición que escala si el jugador permanece dentro. Los zombis que pisan lava se encienden y estallan al morir, con daño de proximidad. El FOV base se ajustó a 65° y la imagen usa niebla naranja, iluminación cálida y HUD de ronda a la izquierda y puntos/munición a la derecha. En móvil, los objetivos táctiles se distribuyen en una cuadrícula sin solaparse; el menú incluye instrucciones para instalar la PWA.

La imagen del menú, las texturas de asfalto, concreto, metal y autobús, la señal de la terminal y los sprites de bruma, polvo e impactos se sirven desde `assets/`. No se cargan recursos de Internet. El zombi usa un rig jerárquico de huesos con marcha y embestida; su malla aún es de baja poligonización. La M1911 y la HUD son diseños originales inspirados por la disposición de las referencias, no archivos extraídos de BO2. Barricadas, enemigos especiales y arsenal completo se trabajarán por fases. Consulta [docs/ROADMAP.md](docs/ROADMAP.md).

## Estructura

- src/main.js: escena, lógica de partida e interfaces.
- src/style.css: interfaz, menús y HUD.
- assets/images, assets/textures y assets/sprites: arte local original para menú y escena.
- vendor/three.module.js.gz: copia comprimida local del motor 3D.
- tools/server.mjs: servidor local sin dependencias.

## Licencias

- Three.js 0.180.0: licencia MIT. Ver THREE-LICENSE.txt.
- Los demás elementos visuales y sonoros del prototipo son originales para este proyecto.
