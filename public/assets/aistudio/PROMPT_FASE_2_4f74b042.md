# FASE 2 de 5 · Conducción y reglas

## Idea del producto
APEX RIDER es un juego 3D de motos para navegador (ordenador y móvil en horizontal), de un jugador. Un piloto desconocido conduce una APEX R600 ficticia, compite contra 7 rivales y avanza por 10 carreras hasta la Gran Final. Conducción *simcade*, estética deportiva y sobria.

## Línea de tiempo
1. La carrera (hecha) → **2. Conducción y reglas (AHORA)** → 3. Temporada → 4. Personalidad → 5. Acabado.

## Objetivo
Que pilotar se sienta bien, los errores se entiendan y se cumplan las reglas de carrera.

## Antes de cambiar nada
Lee `LEYES.md`. Revisa el código existente, ejecuta compilación y pruebas si puedes, y di qué hay, qué falla y qué vas a tocar. Arregla primero los fallos de la fase 1. No reescribas lo que funciona.

## Tareas
1. Afinar la conducción: entrar pasado abre la trazada; acelerar a fondo muy inclinado desestabiliza un poco; inclinación suave; sensación de velocidad (campo de visión y vibración ligera).
2. Choques: el leve frena y desvía poco; el grave (mucha diferencia de velocidad) provoca vuelco breve, fundido y reaparición con 3 s de espera.
3. Reaparición según `LEYES.md`: nunca más adelante ni dentro de otro vehículo. Avisos visibles de salida de pista y penalización.
4. Trazada ideal calculada desde el circuito, con línea visible y aviso de frenada.
5. Tres perfiles (Asistido, Estándar, Experto) según la tabla de `LEYES.md`. Experto, además, pierde más velocidad al cometer errores.
6. Dos cámaras: trasera (por defecto) y depósito. Tecla `C` y opción en pausa.
7. Pantalla de Ajustes, accesible desde portada y pausa: perfil, sensibilidad, cámara, trazada (en Estándar), invertir acelerador y freno, botones táctiles normales o grandes. Se guardan solos mediante `src/storage/`. En pausa, el cambio de perfil afecta a los rivales en la siguiente salida.
8. Mensajes de adelantamiento, vuelta completada, última vuelta y bandera a cuadros.
9. Límite de 15 minutos → «Sin resultado». Estimación del tiempo de los rivales que no han llegado.
10. Pruebas para penalizaciones, reaparición y lectura de ajustes dañados.

## Fuera de esta fase
Temporada, progreso, nuevos circuitos, paddock, garaje, sonido, rebufo, decorado nuevo.

## Criterios de aceptación
- Frenar tarde en la curva más cerrada saca la moto de la trazada.
- Tras reaparecer, la moto está 3 s parada y no ha ganado puestos.
- En una carrera normal los rivales no chocan continuamente.
- Asistido muestra línea y aviso; Experto no muestra ninguno.
- Los ajustes siguen tras recargar; con `localStorage` bloqueado o dañado el juego arranca y avisa.
- La pausa no altera el cronómetro.
- Todo lo de la fase 1 sigue funcionando.

## Al terminar
Informa con: **Hecho**, **Archivos cambiados**, **Valores de conducción y cómo ajustarlos**, **Cómo probarlo**, **Pendiente y problemas conocidos**. Di qué no has podido comprobar.
