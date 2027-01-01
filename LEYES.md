# LEYES del proyecto APEX RIDER

Reglas fijas. Léelas antes de cambiar nada. Si este archivo contradice a `IDEA.md`, manda este archivo.

## 1. Coste cero

- Sin servicios de pago, sin tarjeta y sin claves de API.
- El juego **no usa la API de Gemini** ni ningún otro servicio en tiempo de ejecución. Sin Firebase, base de datos, login, analítica ni backend propio.
- Los recursos se generan con código (modelos 3D, texturas canvas, shaders y Web Audio) o, si la IA puede descargarlos y verificarlos directamente, se permiten recursos gratuitos con licencia CC0 comprobada guardados dentro del proyecto (nunca enlazados a webs externas) y anotados en `CREDITS.md`. No se inventan direcciones ni se da por descargado nada sin verificar; el juego no debe depender de descargas externas.
- Dependencias solo gratuitas y de código abierto. No añadas una dependencia sin decir para qué sirve.

## 2. Tecnología

- React + TypeScript + Vite (la plantilla web de AI Studio).
- **Three.js directo** para la escena 3D. Sin React Three Fiber ni motores de físicas.
- React solo para pantallas, menús y HUD. El bucle del juego no depende del renderizado de React; el HUD se actualiza como máximo 10–15 veces por segundo.
- CSS normal con variables. Fuentes con `@fontsource/barlow-condensed` y `@fontsource/inter`, sin CDN.
- Vitest para probar la lógica pura.
- Si la plantilla trae servidor u otros archivos propios de AI Studio, no los borres ni añadas rutas. El juego debe funcionar como web estática (`vite build`).

## 3. Estructura de carpetas

Dentro de la carpeta de código de la plantilla (normalmente `src/`). No muevas los archivos propios de la plantilla.

```
src/
  game/            lógica y 3D, sin React
    core/          bucle, estados, configuración
    physics/       conducción y colisiones
    track/         construcción de circuitos desde datos
    rivals/        IA
    race/          salida, vueltas, posiciones, penalizaciones, resultados
    input/         teclado y táctil
    camera/
    render/        escena, moto, entorno
    audio/
  ui/
    screens/       una pantalla por archivo
    hud/
    components/
  data/            circuitos, eventos y rivales (solo datos)
  storage/         guardado local
  styles/
tests/             pruebas de lógica pura
```

Ningún archivo debe pasar de unas 300 líneas: divide antes.

## 4. Estilo

**Código:** TypeScript estricto, sin `any`. Nombres de código en inglés; textos visibles en español, reunidos en `src/ui/strings.ts`. Los valores ajustables (velocidad, frenada, dificultad) van en `src/game/core/config.ts`.

**Visual:** semirrealista cinematográfico: luz dramática, materiales físicos, reflejos creíbles, profundidad atmosférica y color cuidado. Ambientes estrella: atardecer dorado y noche con focos. Sin neón ni aspecto infantil.

| Uso | Color |
|---|---|
| Fondo | `#101418` |
| Paneles | `#1B232B` |
| Superficie secundaria | `#303A43` |
| Texto | `#F2F4F5` |
| Texto secundario | `#A7B1BA` |
| Acción principal, jugador | `#FF5A36` |
| Datos secundarios | `#77C7E8` |
| Éxito | `#83C99A` |
| Advertencia | `#F2B84B` |

Titulares en Barlow Condensed; interfaz en Inter; cifras tabulares. Ningún estado se comunica solo con color.

## 5. Decisiones fijas del juego

**Carrera**
- 8 pilotos: el jugador (#27) y 7 rivales. Una sola moto, la APEX R600, con el mismo rendimiento base.
- Unidades en metros y segundos. Circuitos cerrados definidos por puntos de control (curva Catmull-Rom), 1.500–2.000 m por vuelta, sin cruces, vuelta de 45–60 s.
- Vueltas por evento 1–10: 3, 3, 3, 3, 4, 3, 4, 4, 4, 5.
- Una vuelta cuenta solo si se han pasado en orden todos los puntos de control.
- Transmisión automática. Freno tiene prioridad sobre acelerador.

**Penalización y recuperación**
- Salirse reduce la velocidad. Si te alejas demasiado o sufres un choque grave, la moto reaparece en el último punto seguro (nunca más adelante) y queda **detenida 3 segundos**. Esa es toda la penalización: no se suma tiempo aparte.
- Nunca se reaparece dentro de otro vehículo.

**Fin de carrera**
- No hay descalificaciones. «Sin resultado» solo por abandono o al superar 15 minutos de carrera (la pausa no cuenta).
- Cuando el jugador llega, el tiempo de los rivales que faltan se estima por la distancia restante.

**Ayudas**

| Perfil | Trazada | Aviso de frenada | Rivales |
|---|---|---|---|
| Asistido | siempre | temprano | × 0,93 |
| Estándar (por defecto) | opcional | discreto | × 1,00 |
| Experto | no | no | × 1,03 |

**Rivales**
- La habilidad crece del evento 1 (0,80 del límite de la moto) al 10 (0,97). Con el multiplicador del perfil nunca pasa de 1,00. Sin teletransportes ni velocidad punta superior a la del jugador.
- Recurrentes: Nora Vidal (regular), Iker Salas (agresivo), Mako Ferrer (rápido en curvas). Resto: Lucía Ortega, Teo Marín, Dani Roca, Vera Soler.

**Temporada**
- Evento 1 abierto. Terminar un evento, en cualquier puesto, abre el siguiente.
- Oro: 1.º. Plata: 2.º–3.º. Bronce: 4.º–8.º.
- «Campeón APEX» solo al ganar el evento 10. Una vez conseguido, no se pierde.
- Repetir solo sustituye una marca si la mejora.

**Guardado**
- `localStorage`, clave `apexrider.save.v1`, con número de versión. Todo acceso pasa por `src/storage/` y va protegido con try/catch.

## 6. Lo que no se debe romper

1. El juego arranca sin errores en la consola.
2. Se puede completar una carrera con teclado y con pantalla táctil.
3. La pausa detiene tiempo, rivales y sonido; perder el foco pausa sola.
4. Las vueltas y posiciones son correctas.
5. El progreso guardado nunca se borra ni se corrompe al actualizar; si cambia el formato, se migra.
6. Reiniciar, abandonar y borrar progreso piden confirmación.
7. Las funciones de fases anteriores siguen funcionando.

## 7. No se hará en la versión 1

Multijugador, fantasmas, mundo abierto, más motos, compras, mejoras o tuning, combustible, desgaste, daños, boxes, cambio manual, clima dinámico, editor, contrarreloj, cinemáticas, cuentas, nube, anuncios.

## 8. Cómo trabajar (para la IA)

1. Antes de escribir, revisa el código existente y explica en pocas líneas qué hay y qué vas a tocar.
2. Haz cambios pequeños. No reescribas lo que funciona ni cambies la tecnología.
3. No hagas tareas de fases futuras.
4. Ejecuta la compilación y las pruebas si el entorno lo permite. Si no puedes comprobar algo, dilo; no afirmes que funciona.
5. Termina con: **Hecho**, **Archivos cambiados**, **Cómo probarlo**, **Pendiente y problemas conocidos**.
