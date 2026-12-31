# FASE 1 de 5 · La carrera

## Idea del producto
APEX RIDER es un juego 3D de motos para navegador (ordenador y móvil en horizontal), de un jugador. Un piloto desconocido conduce una APEX R600 ficticia, compite contra 7 rivales y avanza por 10 carreras hasta la Gran Final, el Campeonato Oficial. Conducción *simcade*: fácil de entender, con frenada e inclinación creíbles. Estética deportiva y sobria.

## Línea de tiempo
**1. La carrera (AHORA)** → 2. Conducción y reglas → 3. Temporada → 4. Personalidad → 5. Acabado.

## Objetivo
Que se pueda jugar una carrera completa y divertida de principio a fin.

## Antes de cambiar nada
Lee `LEYES.md` (adjunto). Revisa todos los archivos que ya existan, incluida la plantilla, resume en pocas líneas qué hay y di tu plan. Después, continúa sin esperar confirmación. Si `LEYES.md` no está en la raíz del proyecto, guárdalo tal cual.

## Tareas
1. Preparar la estructura de carpetas de `LEYES.md` con Three.js y TypeScript estricto.
2. Bucle de juego con paso de simulación fijo (60 Hz) separado del dibujado.
3. Circuito 1, «Vuelta de acceso»: construido desde un archivo de datos, amplio (unos 14 m de ancho), seco, curvas fáciles, escapatorias, pianos, barreras y línea de meta. 1.500–2.000 m.
4. APEX R600 y piloto hechos por código: carenado, dos ruedas que giran y tocan el suelo, inclinación en curva. Dorsal 27, naranja.
5. Conducción: aceleración progresiva, freno, giro progresivo (no de golpe), menor capacidad de giro a alta velocidad. Valores en `config.ts`.
6. 7 rivales que siguen la trazada con distinta velocidad y carril, frenan en curvas y evitan solaparse. Choques simples: restan algo de velocidad.
7. Parrilla, cuenta atrás 3-2-1-GO (el acelerador no actúa antes), puntos de control, 3 vueltas y posiciones en vivo.
8. Fuera del asfalto se pierde velocidad. Si el jugador queda muy lejos o atascado, reaparece en el último punto seguro y espera 3 s.
9. Cámara trasera que se aleja un poco con la velocidad.
10. Controles: WASD y flechas a la vez; `Esc` pausa. Táctil: girar (izquierda/derecha) abajo a la izquierda, freno y acelerador abajo a la derecha, pausa arriba a la derecha; multitáctil y freno con prioridad. En vertical, pedir que se gire el móvil y pausar.
11. Pantallas: portada con «Correr» y los controles explicados; HUD (posición, vuelta, tiempo, velocidad, avisos); pausa (continuar, reiniciar y salir, con confirmación); resultados (puesto, tiempo, diferencia, mejor vuelta, tabla de 8, reintentar, portada).
12. Pausa automática al perder el foco. Mensaje claro si no hay WebGL.
13. Pruebas de Vitest para vueltas, puntos de control y posiciones.

## Fuera de esta fase
Temporada, calendario, paddock, garaje, guardado, ajustes, perfiles de ayuda, otras cámaras, otros circuitos, sonido. No pongas botones de cosas que aún no existen.

## Criterios de aceptación
- Compila sin errores y la consola está limpia al jugar.
- Se completa una carrera de 3 vueltas con teclado y con táctil.
- Vuelta de 45–60 s a buen ritmo.
- Nadie se mueve antes del GO.
- Un atajo o ir en sentido contrario no suma vuelta.
- La pausa congela tiempo y rivales.
- Los resultados muestran 8 pilotos sin puestos repetidos.
- Acelerar y girar a la vez funciona en táctil.
- Un jugador prudente no queda descolgado sin remedio y uno bueno puede ganar.

## Al terminar
Informa con: **Hecho**, **Archivos cambiados**, **Cómo probarlo**, **Pendiente y problemas conocidos**. Di expresamente qué no has podido comprobar.
