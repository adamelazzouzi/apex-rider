# FASE 3 de 5 · La temporada

## Idea del producto
APEX RIDER es un juego 3D de motos para navegador (ordenador y móvil en horizontal), de un jugador. Un piloto desconocido conduce una APEX R600 ficticia, compite contra 7 rivales y avanza por 10 carreras hasta la Gran Final. Terminar una carrera abre la siguiente; solo ganar la décima da el título.

## Línea de tiempo
1. La carrera y 2. Conducción y reglas (hechas) → **3. Temporada (AHORA)** → 4. Personalidad → 5. Acabado.

## Objetivo
Que se pueda jugar la temporada completa, de principio a fin, sin perder el progreso.

## Antes de cambiar nada
Lee `LEYES.md`. Revisa el código existente, ejecuta compilación y pruebas si puedes, y di qué hay, qué falla y qué vas a tocar. Conserva los ajustes ya guardados.

## Tareas
1. Datos de los eventos y un trazado distinto por evento, con decorado sencillo y color propio:

| # | Nombre | Vueltas | Carácter del trazado |
|--:|---|--:|---|
| 1 | Vuelta de acceso | 3 | el actual |
| 2 | Curvas del valle | 3 | curvas enlazadas |
| 3 | Puerto de altura | 3 | horquillas |
| 4 | Ribera urbana | 3 | curvas lentas entre muros |
| 5 | Autódromo Norte | 4 | rectas largas y curvas rápidas |
| 6 | Bosque húmedo | 3 | técnico y fluido |
| 7 | Costa del viento | 4 | rápido y abierto |
| 8 | Nocturna APEX | 4 | autódromo mixto |
| 9 | Prueba de clasificación | 4 | muy técnico |
| 10 | Campeonato Oficial — Gran Final | 5 | gran autódromo |

2. Una prueba automática que valide cada trazado: longitud, sin cruces, sin curvas imposibles y parrilla en recta.
3. Paddock 3D sencillo (boxes, moto, nombre y número, «Carrera X de 10», próxima carrera, calendario, garaje, mejor resultado reciente y aviso de desbloqueo).
4. Calendario con estados Completado, Disponible y Bloqueado (texto e icono), medalla y mejor puesto. Un evento bloqueado dice cuál hay que terminar antes.
5. Briefing: trazado en miniatura, entorno, vueltas, objetivo, perfil, cámara, controles; «Comenzar» y «Volver».
6. Garaje: moto giratoria, categoría, perfil y cámara.
7. Portada final: moto al ralentí, «Empezar temporada» o «Continuar», Garaje, Ajustes, Créditos.
8. Resultados: medalla, comparación con la mejor marca, siguiente carrera, reintentar, paddock. Recomendación breve si queda 4.º o peor. Estados de la final según `IDEA.md` (campeón, podio, participación).
9. Guardado en `apexrider.save.v1`: desbloqueos, eventos terminados, mejor puesto, tiempo y vuelta, ajustes y estado de la campaña. «Restablecer progreso» con confirmación. Aviso si no se puede guardar.
10. Si un circuito falla al cargar: Reintentar o volver al paddock. Liberar memoria 3D al cambiar de circuito.
11. Modo pruebas: 5 pulsaciones en la versión, en Créditos. Abre todos los eventos, muestra fps y permite terminar la carrera en un puesto elegido. **Nunca escribe en la partida guardada** y muestra un rótulo visible.
12. Pruebas de desbloqueo, medallas, mejores marcas, título y restablecimiento.

## Fuera de esta fase
Ambientes detallados, noche o lluvia elaboradas, personalidades de rivales, rebufo, presentación de la final, sonido.

## Criterios de aceptación
- Partida nueva: solo el evento 1; textos de estado vacío en lugar de ceros.
- Terminar en 8.º abre el siguiente; abandonar no.
- El progreso sobrevive a recargar y a cerrar el navegador.
- Un resultado peor no sustituye al mejor.
- «Campeón APEX» solo al ganar el 10, y no se pierde después.
- Los 10 trazados pasan la validación y tienen las vueltas de la tabla.
- Salir del modo pruebas deja la partida como estaba.
- Cambiar 10 veces de circuito no degrada el rendimiento.
- Lo de las fases 1 y 2 sigue funcionando.

## Si no cabe en una sola respuesta
Haz primero datos, guardado y pantallas con 3 trazados; dilo en «Pendiente» y añade los 7 restantes cuando te lo pida. No entregues trazados sin validar.

## Al terminar
Informa con: **Hecho**, **Archivos cambiados**, **Cómo probarlo**, **Pendiente y problemas conocidos**. Di qué no has podido comprobar.
