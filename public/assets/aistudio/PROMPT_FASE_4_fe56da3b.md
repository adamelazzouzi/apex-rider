# FASE 4 de 5 · Personalidad

## Idea del producto
APEX RIDER es un juego 3D de motos para navegador (ordenador y móvil en horizontal), de un jugador. Un piloto desconocido conduce una APEX R600 ficticia, compite contra 7 rivales y avanza por 10 carreras hasta la Gran Final. Estética deportiva, sobria y estilizada.

## Línea de tiempo
1. La carrera, 2. Conducción y reglas y 3. Temporada (hechas) → **4. Personalidad (AHORA)** → 5. Acabado.

## Objetivo
Que cada carrera se reconozca, ofrezca un reto propio y la final se sienta especial.

## Antes de cambiar nada
Lee `LEYES.md`. Revisa el código existente, ejecuta compilación y pruebas si puedes, y di qué hay, qué falla y qué vas a tocar. No cambies el formato del guardado.

## Tareas
1. Ambiente por evento, con piezas reutilizables y geometría instanciada:
   1 pista de pruebas con conos y señales · 2 valle verde · 3 roca, barreras y altura · 4 edificios, muros y gradas · 5 autódromo con boxes · 6 árboles, cielo cubierto y asfalto brillante · 7 mar, acantilado y viento · 8 noche con focos (sin una luz dinámica por farola) · 9 circuito técnico con señalización · 10 gran autódromo con gradas llenas.
2. Altura visual suave en 2, 3 y 7, sin efecto en la física.
3. Asfalto con marcas, líneas y desgaste mediante texturas generadas en canvas.
4. Rivales con los nombres de `LEYES.md`, número y color propio. Nora regular; Iker apura más en los adelantamientos; Mako más rápida o rápido en curvas. Errores ocasionales y visibles (abrirse, perder velocidad).
5. Curva de dificultad del evento 1 al 10 según `LEYES.md`.
6. Rebufo: cerca y detrás de otra moto en recta, algo más de aceleración y punta, con indicador discreto. Vale para todos.
7. Evento 6: 10 % menos de agarre, indicado en el briefing.
8. Gran Final: presentación de la parrilla de menos de 10 s y que se puede saltar, rótulos de retransmisión y pantalla especial de campeón.
9. Mejorar silueta de moto y piloto (carenado, horquilla, discos, postura agachada en recta).

## Fuera de esta fase
Clima dinámico, sonido, ajustes de calidad, cinemáticas, modos o motos nuevas. No descargues recursos externos.

## Criterios de aceptación
- Los 10 eventos se distinguen en una captura sin textos.
- Ningún decorado invade la pista ni tapa una curva.
- De noche y en húmedo se distinguen asfalto y bordes.
- El rebufo se nota y se indica.
- Ningún rival supera la velocidad punta del jugador sin rebufo ni se teletransporta.
- La dificultad nunca baja de un evento al siguiente.
- El rendimiento de la final sigue siendo jugable en móvil; di cuántas llamadas de dibujado y triángulos tiene.
- Lo de las fases anteriores sigue funcionando, incluida la validación de trazados.

## Si no cabe en una sola respuesta
Entrega primero eventos 1–5 y los rivales, y deja 6–10 en «Pendiente».

## Al terminar
Informa con: **Hecho**, **Archivos cambiados**, **Cómo probarlo**, **Pendiente y problemas conocidos**. Di qué no has podido comprobar.
