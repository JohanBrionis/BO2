# Referencia de mecánicas de TranZit

Notas tomadas para orientar este prototipo. El mapa y los recursos visuales del proyecto son una recreación original; no se extraen archivos de Black Ops II.

## Bus Depot y lava

- La guía de Bus Depot documenta grietas de lava frente a la terminal y describe el modo Survival como la sala del depot, sin el bus ni los sistemas de viaje de TranZit.
- En la ruta de TranZit, el Diner tiene un estanque de lava en medio del estacionamiento; el bus sirve como paso seguro. Este proyecto toma el lenguaje visual de esa zona para el cráter del patio y elimina el bus, tal como pidió el usuario.
- Las guías describen daño al jugador al pisar lava y zombis incendiados que estallan al morir; la explosión puede derribar al jugador. El prototipo aplica daño periódico creciente mientras el jugador sigue sobre la grieta, deja enfriar el daño al salir y prende a los zombis al cruzarla.

## Detalles que se trasladan

- El arma inicial es una M1911; el modo Zombies comienza con esa pistola, cuchillo y granadas.
- Las compras de pared del hall incluyen M14 y Olympia por 500 puntos; la caja cuesta 950 puntos.
- La puntuación aumenta por impactos y bajas. El HUD usa ronda roja, puntuación y lectura de cargador/reserva en las esquinas.
- El manual oficial describe indicador de daño rojo y pantalla progresivamente enrojecida cuando se acumula daño; se usa como referencia para el destello y la sacudida de pantalla.

## Fuentes

- [ZFRR: Bus Depot y ubicaciones de TranZit](https://zfrr.me/hub/tranzit-locations/)
- [ZFRR: guía de TranZit, zombis en llamas, armas y caja](https://zfrr.me/hub/tranzit/)
- [Manual oficial de Call of Duty: Black Ops II (Activision)](https://support.activision.com/servlet/servlet.FileDownload?file=00PU0000004Yih2MAC&retURL=%2Fapex%2Flicense)
