# Última Guardia — Terminal Cero

Supervivencia 3D por rondas en una terminal abandonada. Recorre el patio y la sala de espera, rodea la grieta de lava y abre pasos con los puntos que ganas al combatir. El juego incluye 38 armas, cuatro máquinas de ventajas, una caja con premio 3D, una ventana reparable y tres dificultades.

## Iniciar

En Windows, descarga y extrae el repositorio completo. Abre **Iniciar_Ultima_Guardia.bat**. PowerShell, incluido con Windows, sirve el juego en `http://127.0.0.1:3000/` y abre el navegador. Para este inicio no necesitas instalar Node.js ni tener permisos de administrador. Cierra la ventana del servidor cuando termines.

Para desarrollo con Node.js, puedes usar `npm start`. Se necesita un navegador con WebGL 2. Si el motor 3D no inicia, revisa que la aceleración gráfica del navegador esté habilitada.

En móvil, abre la página HTTPS. Puedes jugar en horizontal o vertical e instalar el acceso desde el menú. Cuando el navegador termine de guardar la primera carga, el juego puede abrirse sin conexión. Vuelve a cargar con Internet para recibir actualizaciones.

## Controles

| Acción | Teclado y ratón | Móvil |
| --- | --- | --- |
| Moverse y mirar | WASD y ratón | Joystick izquierdo y arrastre a la derecha |
| Disparar y apuntar | Clic izquierdo y derecho | Gatillo derecho con arrastre, disparo auxiliar izquierdo y mira |
| Correr, agacharse y saltar | Shift, Ctrl o C, espacio | Correr, Agacha y Saltar |
| Recargar, usar y cambiar de arma | R, E, teclas 1–2 o rueda | Carga, Usar y Arma |
| Pausar | Esc | Botón superior izquierdo |

**Opciones** guarda dificultad, sensibilidad, inversión vertical, gráficos y los niveles de audio en este navegador. Para priorizar FPS, usa **Automática** o **Rendimiento**. **Alta** activa los materiales con relieve, luz local y haces de niebla. Puedes controlar sombras y partículas por separado.

El juego guarda el equipo al terminar cada ronda. Elige **Continuar** para volver al inicio de la siguiente. En Opciones puedes cambiar el campo de visión, la sangre, los destellos y la imagen de carga usando una captura de tu dispositivo.

## Desarrollo y entrega

El juego, el motor y los recursos se sirven desde el repositorio. Para regenerar la copia de Three.js con sus dependencias de desarrollo, ejecuta `npm run build:vendor`. Para comprobar la lógica se usa `node --test tools/tests/*.test.mjs`.

- `src/core` contiene el ciclo de juego, los controles, el audio y la persistencia.
- `src/gameplay`, `src/ai` y `src/data` contienen la arena, el combate, la navegación y las reglas.
- `src/render` y `src/ui` contienen los modelos, la escena y la interfaz.
- `assets` contiene arte local. El inicio sin conexión se prepara en `service-worker.js`.

Para alojarlo en Netlify o Cloudflare Pages, configura el repositorio como **sitio estático**, sin comando de compilación y con `.` como directorio de salida.

Consulta el [estado frente al prompt inicial](docs/ROADMAP.md) y las [referencias de diseño](docs/REFERENCIA_TRANZIT.md).

## Licencias

Three.js 0.180.0 se distribuye con su licencia MIT en [THREE-LICENSE.txt](THREE-LICENSE.txt). Los créditos de las manos de para (OpenGameArt), los modelos de MakeHuman y los materiales de Poly Haven se detallan en [manos y arsenal](assets/models/CREDITOS.md), [infectados](assets/models/INFECTADOS.md) y [materiales](assets/textures/FUENTES.md). El banco de madera de Kirill Sannikov se acredita en las [referencias de arte](docs/REFERENCIA_TRANZIT.md). El sonido se sintetiza localmente.
