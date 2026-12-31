# APEX RIDER — Camino al Campeonato

> **Documento de definición de producto · Versión 1.0**  
> **Género:** carreras de motos en 3D · **Modo:** un jugador · **Plataforma objetivo:** navegador de escritorio y móvil  
> **Dirección técnica prevista:** experiencia 3D en navegador basada en Three.js

---

## 1. Resumen del producto

**APEX RIDER** es un minijuego de carreras de motos en 3D en el que el jugador comienza como un piloto desconocido y se abre camino por un circuito de competición hasta disputar el **Campeonato Oficial**, la décima y última carrera.

La experiencia se organiza alrededor de una moto deportiva, un paddock central y una temporada de diez eventos. Cada carrera presenta un circuito, una atmósfera y un reto de conducción distintos. El jugador compite contra siete rivales controlados por el juego, aprende a frenar y trazar curvas, mejora sus resultados y desbloquea el siguiente evento hasta llegar a la gran final.

El objetivo no es construir un simulador profesional ni un mundo abierto enorme. Es ofrecer una experiencia de carreras compacta, atractiva y pulida: **entrar, elegir una carrera, sentir la velocidad, competir y querer intentarlo otra vez**.

### Propuesta de valor

- **Una meta clara:** diez carreras con un final reconocible: ganar el Campeonato Oficial.
- **Sensación de pilotaje:** aceleración, frenada, inclinación en curva, adelantamientos y consecuencias al salirse de la trazada.
- **Presentación de calidad:** moto y circuitos 3D con materiales, iluminación, sombras, animaciones y una interfaz cuidada.
- **Acceso inmediato:** se juega desde el navegador, sin instalar un cliente independiente.
- **Progreso comprensible:** cada carrera completada abre la siguiente; el resultado determina la valoración, no si el jugador puede seguir disfrutando del juego.

### Frase de presentación

**Diez carreras. Una moto. Un campeonato que ganarte.**

---

## 2. Público objetivo y necesidad

### Público principal

Personas que disfrutan de los juegos de velocidad, las motos deportivas y la competición arcade con una presentación realista. Buscan partidas cortas, controles fáciles de entender y una progresión con objetivos concretos, sin tener que aprender un simulador complejo.

### Público secundario

- Jugadores ocasionales que quieren una experiencia 3D vistosa para partidas de pocos minutos.
- Aficionados a las motos que valoran la estética de los circuitos, el sonido del motor y la sensación de velocidad.
- Usuarios de ordenador o móvil que prefieren jugar directamente en el navegador.

### Por qué alguien querría jugar

El juego combina tres motivaciones sencillas: dominar una moto, superar a rivales reconocibles y acercarse a una final importante. Cada carrera debe dejar una pequeña sensación de progreso: haber aprendido una curva, conseguido un adelantamiento difícil, mejorado el puesto o desbloqueado el siguiente circuito.

No se necesita conocer el motociclismo real para empezar. Las ayudas visuales y la transmisión automática hacen que el primer evento sea accesible; la velocidad, la frenada y la precisión de las curvas permiten seguir mejorando.

---

## 3. Fantasía, mundo y tono

### El mundo

La acción sucede en **el Circuito APEX**, una organización ficticia que celebra una temporada de carreras en distintos recintos de una misma región. El mundo se presenta desde un **paddock 3D central**: boxes, garaje, asfalto, gradas lejanas, señalética y una pantalla de clasificación.

Desde el paddock se accede al calendario de diez eventos. Cada carrera transporta al jugador a un circuito cerrado distinto: instalaciones de pruebas, carreteras de montaña cerradas al tráfico, trazados urbanos preparados para competición y autódromos profesionales.

El mundo debe sentirse conectado y creíble, pero no es un mundo abierto. No se conduce libremente entre carreras ni se explora una ciudad sin objetivo. El paddock funciona como espacio de preparación y como centro visual de la temporada.

### Papel del jugador

El jugador es un piloto nuevo que recibe una plaza en la categoría de acceso del Circuito APEX. Su moto ya está preparada para competir. A medida que completa los eventos, gana reconocimiento y consigue una invitación a la carrera oficial.

### Tono

- Competición seria y emocionante, sin violencia ni humor caricaturesco.
- Sensación de velocidad y riesgo controlado.
- Presentación de retransmisión deportiva: cronómetro, posiciones, número de piloto, banderas y resultados.
- Narrativa ligera. La historia se cuenta con nombres de eventos, comentarios breves y evolución del calendario; no se interrumpe la carrera con escenas largas.

---

## 4. Pilares de diseño

1. **Pilotar debe sentirse bien.** La moto responde con claridad y transmite aceleración, frenada e inclinación. Los errores se entienden y se pueden corregir.
2. **Cada carrera aporta algo distinto.** Cambian el trazado, la ambientación, el ritmo y la dificultad, no solo el nombre del nivel.
3. **La progresión nunca resulta confusa.** El jugador siempre sabe qué carrera tiene disponible, qué necesita hacer y qué ha conseguido.
4. **Realismo visual, accesibilidad jugable.** El aspecto es creíble y detallado, pero los controles y la física se mantienen en un estilo *simcade*: más accesible que un simulador estricto.
5. **Calidad antes que cantidad.** Una moto bien resuelta, diez carreras diferenciadas y una experiencia estable valen más que muchas motos, sistemas o modos incompletos.

---

## 5. Bucle principal de juego

El ciclo principal es:

1. **Llegar al paddock.** El jugador ve su moto, el estado de la temporada y la próxima carrera disponible.
2. **Consultar el calendario.** Elige el evento desbloqueado o repite uno anterior para mejorar su resultado.
3. **Leer el briefing.** Conoce el circuito, el número de vueltas, las condiciones y el objetivo recomendado.
4. **Prepararse.** Confirma la moto, la dificultad y las ayudas de conducción disponibles.
5. **Correr.** Compite contra siete rivales, completa las vueltas, adelanta y evita perder tiempo con salidas de pista o choques.
6. **Recibir el resultado.** Ve su posición, tiempo, diferencia con el ganador y valoración de la carrera.
7. **Progresar.** Desbloquea el siguiente evento al terminar la carrera, o vuelve a intentarlo para mejorar su puesto.

Una carrera normal debe durar aproximadamente entre **2 y 4 minutos**, según el circuito y el ritmo del jugador. La final puede durar algo más.

---

## 6. La moto y el sistema de conducción

### Moto principal

El juego incluye una única moto deportiva ficticia: **APEX R600**. Es una moto de competición de media cilindrada, con carenado completo, postura deportiva y decoración del equipo APEX.

La moto debe tener una silueta reconocible, proporciones coherentes, ruedas y frenos detallados, suspensión visible, materiales diferenciados y animaciones de piloto. No se utilizan marcas ni modelos reales.

### Sensaciones de pilotaje

El manejo busca un punto intermedio entre arcade y simulación:

- La aceleración es progresiva y la velocidad punta depende de la recta y de la trazada.
- La moto se inclina al girar y necesita reducir velocidad para tomar curvas cerradas.
- Frenar demasiado tarde o entrar pasado provoca una trazada abierta y pérdida de tiempo.
- Acelerar con demasiada fuerza al salir de una curva puede desestabilizar ligeramente la moto.
- Las colisiones con rivales afectan a la estabilidad y a la velocidad, pero no provocan daños permanentes.
- La transmisión es automática. El jugador no debe gestionar marchas ni embrague.
- La inclinación se calcula junto con la dirección; no se exige un control separado de contramanillar.

### Ayudas de conducción

Se ofrecen tres perfiles, elegibles antes de una carrera y modificables desde Ajustes:

- **Asistido:** línea de trazada visible, aviso de frenada más temprano y rivales algo menos exigentes.
- **Estándar:** trazada opcional, avisos discretos y rivales equilibrados. Es el perfil recomendado.
- **Experto:** sin avisos de frenada; rivales más rápidos y menos margen para recuperar errores.

Las ayudas no cambian el recorrido ni bloquean contenido. El jugador puede cambiar de perfil sin perder el progreso.

### Cámara

La cámara principal es una persecución trasera dinámica, colocada ligeramente por encima de la moto. Mantiene al piloto visible, muestra suficiente pista y se aleja sutilmente al aumentar la velocidad.

Se permite alternar a una cámara cercana al casco o al depósito. La cámara no cambia la dificultad ni las reglas. En móvil se mantiene por defecto la cámara trasera para no reducir demasiado la visibilidad.

---

## 7. Temporada: las diez carreras

Las carreras 1 a 9 forman el camino de acceso. La décima es el Campeonato Oficial. Los nombres son ficticios y pueden ajustarse durante la producción, pero deben conservar su identidad y progresión.

| # | Evento | Entorno y carácter | Vueltas | Reto principal |
|---:|---|---|---:|---|
| 1 | **Vuelta de acceso** | Circuito de pruebas amplio y seco, con curvas fáciles y escapatorias generosas. | 3 | Aprender aceleración, frenada, curvas y adelantamientos. |
| 2 | **Curvas del valle** | Carretera de montaña cerrada, paisaje verde y curvas enlazadas. | 3 | Mantener el ritmo y no entrar demasiado rápido en las curvas. |
| 3 | **Puerto de altura** | Trazado de montaña con horquillas, desniveles y barreras de protección. | 3 | Frenar con antelación y elegir bien el vértice. |
| 4 | **Ribera urbana** | Circuito urbano temporal, con edificios, muros de seguridad y gradas. | 3 | Precisión en curvas lentas y adelantamientos calculados. |
| 5 | **Autódromo Norte** | Circuito permanente con rectas largas y curvas rápidas. | 4 | Aprovechar rebufos y conservar velocidad punta. |
| 6 | **Bosque húmedo** | Trazado entre árboles, cielo cubierto y asfalto visualmente húmedo. | 3 | Frenar con suavidad y controlar la salida de curva. |
| 7 | **Costa del viento** | Circuito costero, amplias vistas, cambios de elevación y curvas expuestas. | 4 | Mantener una trayectoria limpia en un recorrido rápido. |
| 8 | **Nocturna APEX** | Autódromo iluminado de noche, focos, reflejos y contraste marcado. | 4 | Leer el trazado con iluminación artificial y mantener la concentración. |
| 9 | **Prueba de clasificación** | Circuito técnico de competición con rivales de nivel alto. | 4 | Lograr un resultado sólido para llegar a la final con confianza. |
| 10 | **Campeonato Oficial — Gran Final** | Gran autódromo APEX, gradas llenas, presentación de pilotos y ambiente de retransmisión. | 5 | Ganar la carrera y proclamarse campeón. |

### Reglas de progresión

- La carrera 1 está disponible desde el inicio.
- Cada evento se desbloquea al **terminar la carrera anterior**, independientemente de la posición obtenida. Se evita que un jugador quede bloqueado por no ganar.
- Una carrera se considera terminada si el jugador cruza la meta después de completar todas las vueltas.
- La carrera 10 se desbloquea al terminar la carrera 9.
- El jugador puede repetir cualquier evento ya desbloqueado.
- Los resultados anteriores se conservan; una repetición sustituye el mejor resultado personal solo cuando lo mejora.
- El objetivo de la temporada es completar las diez carreras. El título de **Campeón APEX** se concede únicamente al quedar primero en la carrera 10.
- Si el jugador termina segundo o tercero en la final, completa la temporada con un resultado de podio, pero no recibe el título de campeón. Puede repetir la final.
- Si termina fuera del podio, la temporada queda completada como participación; la final permanece disponible para intentarlo de nuevo.

### Valoración de cada carrera

La clasificación final es el criterio principal:

- **Oro:** 1.º puesto.
- **Plata:** 2.º o 3.º puesto.
- **Bronce:** 4.º puesto o inferior, siempre que se termine la carrera.
- **Sin resultado:** abandono o descalificación por no completar la carrera.

La valoración es motivacional y sirve para comparar intentos. No bloquea carreras ni contenido esencial.

### Rivales

Cada carrera incluye siete rivales con nombres, números y colores identificables. Tres rivales recurrentes actúan como referencias de temporada: un piloto regular, uno agresivo en los adelantamientos y uno especialmente rápido en curvas.

La dificultad de los rivales aumenta de forma gradual entre eventos. No deben hacer trampas evidentes ni teletransportarse para alcanzar al jugador. Sus errores han de ser ocasionales y comprensibles, como abrirse demasiado en una curva o perder velocidad al adelantar.

---

## 8. Pantallas y navegación

La navegación debe ser consistente: el jugador siempre puede identificar dónde está, cómo volver y cuál es la acción principal.

### 8.1. Pantalla de carga

**Objetivo:** preparar el entorno 3D y comunicar que el juego está arrancando.

**Contenido:** logotipo APEX RIDER, imagen o render de la moto, indicador de progreso y una pista breve de control.

**Comportamiento y estados:**
- Mostrar progreso real cuando esté disponible; nunca fingir un porcentaje que se queda detenido.
- Si la escena tarda en cargar, mostrar un mensaje tranquilizador y una indicación para no cerrar la pestaña.
- Si el navegador no admite el renderizado 3D necesario, mostrar una pantalla de incompatibilidad con instrucciones generales para actualizar el navegador o activar la aceleración gráfica.
- Si falla la carga, ofrecer **Reintentar** y **Volver a la portada**.

### 8.2. Portada / menú principal

**Objetivo:** presentar el juego y llevar al usuario a la acción en pocos segundos.

**Elementos:**
- Logo APEX RIDER.
- Moto en un pequeño escenario 3D con animación de ralentí.
- Botón principal **Continuar** o **Empezar temporada**, según exista progreso.
- Acceso secundario a **Garaje**, **Ajustes** y **Créditos**.
- Indicador discreto de guardado local, cuando corresponda.

**Reglas:**
- Primera visita: el botón principal inicia la temporada y abre el paddock con la carrera 1 disponible.
- Con progreso: el botón principal vuelve al paddock y resalta el siguiente evento.
- La portada no debe obligar al usuario a ver una cinemática.

### 8.3. Paddock / centro de temporada

**Objetivo:** ser el hogar entre carreras y dar contexto al progreso.

**Elementos:**
- Escena 3D del garaje y la moto.
- Nombre y número del piloto.
- Progreso de temporada, por ejemplo, **Carrera 4 de 10**.
- Acceso principal **Ir a la próxima carrera**.
- Acceso al **Calendario** y al **Garaje**.
- Panel pequeño con el mejor resultado reciente.

**Comportamiento:**
- Al desbloquear una nueva carrera, aparece una señal visual y una frase breve.
- No se puede iniciar un evento bloqueado desde el paddock.
- Si todos los eventos están completados, la acción principal pasa a ser **Repetir la Gran Final** o **Revisar resultados**.

### 8.4. Calendario de carreras

**Objetivo:** mostrar el recorrido completo de diez eventos y el avance del jugador.

**Elementos:**
- Diez tarjetas o nodos numerados en una línea de temporada.
- Nombre, entorno y estado de cada evento.
- Estados claramente diferenciados: **Completado**, **Disponible**, **Bloqueado**.
- Mejor puesto y medalla en los eventos completados.
- La décima carrera se destaca como final, pero no debe confundirse con un evento disponible antes de tiempo.

**Acciones:**
- Seleccionar una carrera disponible para abrir su briefing.
- Seleccionar una carrera completada para repetirla.
- Seleccionar una bloqueada muestra qué carrera anterior se debe completar.

**Estado vacío:** en una temporada nueva, solo la carrera 1 aparece disponible. Las otras nueve muestran su número y estado bloqueado, sin información excesiva.

### 8.5. Garaje

**Objetivo:** dar presencia a la moto y permitir revisar las ayudas de pilotaje.

**Elementos:**
- Vista 3D giratoria de la APEX R600.
- Nombre de la moto y categoría.
- Perfil de conducción activo: Asistido, Estándar o Experto.
- Selector de cámara preferida.
- Botón **Volver al paddock**.

**Límites deliberados:** no hay compra de piezas, árbol de mejoras, combustible, desgaste, reparaciones ni tuning técnico en la primera versión. La moto tiene el mismo rendimiento para todos los jugadores.

### 8.6. Briefing de carrera

**Objetivo:** preparar al jugador y explicar el reto antes de cargar el circuito.

**Elementos:**
- Nombre y número de evento.
- Imagen o vista 3D breve del circuito.
- Entorno y condiciones de luz/suelo.
- Número de vueltas.
- Objetivo: terminar la carrera y mejorar la posición.
- Perfil de conducción y cámara seleccionados.
- Botón principal **Comenzar carrera** y acción secundaria **Volver**.

**Reglas:**
- El evento y su número de vueltas son fijos.
- La dificultad y cámara pueden cambiarse antes de empezar.
- Si la carga del circuito falla, se vuelve al briefing con opción de reintento.

### 8.7. Pantalla de carrera / HUD

**Objetivo:** informar sin tapar la pista.

**Información permanente:**
- Posición actual, por ejemplo, **3/8**.
- Vuelta actual y total.
- Cronómetro de carrera.
- Indicador de velocidad.
- Referencia de próxima curva o aviso de frenada, cuando las ayudas estén activadas.
- Señalización de salida de pista o penalización, solo cuando ocurra.

**Información temporal:**
- Cuenta atrás de salida: **3, 2, 1, GO**.
- Mensajes breves de adelantamiento, vuelta completada o última vuelta.
- Bandera a cuadros al finalizar.

**Pausa:** abre un panel superpuesto sin abandonar la carrera. El juego se detiene mientras el panel está activo.

**Regla de legibilidad:** el HUD debe mantener una jerarquía clara. La posición, las vueltas y los controles son más importantes que los datos secundarios.

### 8.8. Menú de pausa

**Acciones:**
- **Continuar:** reanuda exactamente la carrera pausada.
- **Reiniciar carrera:** muestra una confirmación antes de volver a la parrilla.
- **Ajustes:** permite modificar volumen, sensibilidad, ayudas y cámara. Los cambios de conducción se aplican al reanudar; si afectan al perfil de rivales, se aplican en la próxima salida.
- **Salir al paddock:** muestra confirmación y abandona el intento actual. No cuenta como carrera completada.

**Regla:** abrir pausa no consume tiempo de carrera ni altera el resultado.

### 8.9. Resultados de carrera

**Objetivo:** convertir el esfuerzo en un resultado claro y dar un siguiente paso.

**Elementos:**
- Posición final y medalla.
- Tiempo del jugador y diferencia con el ganador.
- Tabla de clasificación de los ocho pilotos.
- Mejor vuelta personal, si se ha completado al menos una vuelta válida.
- Mensaje de progreso: siguiente carrera desbloqueada, evento ya completado o estado de la final.
- Botones **Siguiente carrera**, **Reintentar** y **Volver al paddock**.

**Casos:**
- Si el jugador gana, la medalla de oro y el resultado deben destacar.
- Si queda segundo o tercero, se presenta el podio sin llamarlo campeón antes de la carrera 10.
- Si queda cuarto o peor, se reconoce que ha terminado y se muestra una recomendación breve de mejora, sin ridiculizar al jugador.
- Si abandona, no se presenta una clasificación final como si hubiera terminado.
- Tras la carrera 10, la pantalla muestra **Campeón APEX** solo si el jugador queda primero.

### 8.10. Ajustes

**Opciones:**
- Volumen general, música y efectos por separado.
- Sensibilidad de dirección.
- Perfil de conducción.
- Cámara preferida.
- Calidad visual: Automática, Alta y Baja.
- Idioma: español en la primera versión; la interfaz debe diseñarse para poder localizarse más adelante.
- Restablecer progreso, protegido por un cuadro de confirmación explícito.

**Reglas:**
- Los cambios se guardan automáticamente.
- Volver atrás no descarta cambios.
- La calidad Automática es la opción inicial y adapta efectos y resolución a la capacidad del dispositivo.

### 8.11. Créditos

Pantalla sencilla con equipo, herramientas y agradecimientos. No incluye enlaces promocionales invasivos ni interrumpe el flujo principal.

---

## 9. Reglas de carrera y casos límite

Esta sección establece qué ocurre en situaciones normales y excepcionales para que el juego no deje dudas.

### Salida y cuenta atrás

- Todos los pilotos aparecen en una parrilla de ocho participantes.
- La carrera comienza con una cuenta atrás visual y sonora.
- El acelerador puede mantenerse pulsado durante la cuenta atrás, pero la moto no sale hasta la señal **GO**.
- Una salida anticipada no debe descalificar al jugador en la primera versión; como máximo, se ignora la aceleración antes de la señal.

### Vueltas y meta

- Una vuelta cuenta solo cuando el piloto cruza la línea de meta en el sentido correcto y ha recorrido el trazado válido.
- Saltarse una sección o cruzar la meta en sentido incorrecto no completa una vuelta.
- El jugador debe completar todas las vueltas para obtener un resultado definitivo.
- Al cruzar la meta, la carrera termina para el jugador. Los rivales restantes se clasifican con una breve resolución visual, sin obligar a esperar demasiado.

### Salidas de pista

- El circuito tiene límites visuales y físicos reconocibles.
- Si la moto sale del trazado, pierde velocidad y puede regresar por una escapatoria.
- Si queda atascada o se aleja demasiado, se recoloca en la pista en un punto seguro con una penalización de tiempo de **3 segundos**.
- La recolocación nunca debe situar la moto delante de un rival ni dentro de otro vehículo.

### Colisiones

- Las colisiones con rivales reducen velocidad y pueden desviar ligeramente la moto.
- No hay lesiones, destrucción de la moto ni daños persistentes.
- Los contactos leves no deben hacer que el jugador rebote de forma exagerada.
- Si se produce una colisión grave o una caída, la moto vuelve al trazado con una penalización de **3 segundos**.
- Los rivales también deben respetar una distancia mínima razonable para evitar choques constantes.

### Caída y recuperación

- Una caída es un contratiempo, no el final automático de la partida.
- La animación de caída debe ser breve y la recuperación debe devolver al jugador a una zona segura.
- La penalización se comunica en pantalla.
- No se permite reiniciar automáticamente una carrera por una sola caída.

### Abandono y descalificación

- Salir al paddock desde pausa cuenta como abandono.
- Una carrera abandonada no desbloquea el evento siguiente ni concede medalla.
- No hay descalificaciones por reglas deportivas complejas en la primera versión.
- Si el jugador no completa la carrera dentro de un límite amplio de tiempo de sesión, se registra como **Sin resultado** y se ofrece reintentar. El límite debe evitar que una carrera quede abierta indefinidamente, sin presionar a un jugador que conduce despacio.

### Perder

- Perder una carrera no bloquea la temporada si el jugador la ha terminado.
- Un resultado bajo concede bronce y permite avanzar.
- La final puede repetirse hasta obtener el título de campeón.
- No se reinicia la temporada automáticamente por quedar último.

### Reiniciar

- Reiniciar desde pausa siempre pide confirmación: **Reiniciar carrera** / **Seguir compitiendo**.
- Al confirmar, se reinician posición, vuelta, cronómetro, rivales y estado de la moto.
- El intento nuevo no borra el mejor resultado guardado.
- Si el jugador cierra la pestaña durante una carrera, el intento actual se considera abandonado. El progreso de temporada anterior se conserva.

### Guardado y pérdida de datos

- El progreso de campaña y los ajustes se guardan localmente en el navegador.
- El guardado se actualiza al terminar una carrera, desbloquear un evento o cambiar un ajuste.
- Si el almacenamiento local está bloqueado o lleno, se muestra un aviso discreto y se permite seguir jugando durante la sesión, dejando claro que el progreso podría no conservarse al cerrar el navegador.
- No se promete sincronización entre dispositivos ni recuperación de progreso tras borrar los datos del navegador.
- **Restablecer progreso** elimina resultados y desbloqueos locales tras una confirmación explícita.

### Pausa, foco y pestaña inactiva

- La carrera se pausa automáticamente si la pestaña pierde el foco o el dispositivo entra en segundo plano.
- Al volver, aparece el panel de pausa; el jugador debe pulsar **Continuar**.
- En móvil, bloquear la pantalla o cambiar de aplicación pausa la carrera.

### Errores de carga y rendimiento

- Si un circuito no termina de cargar, se muestra un mensaje útil y opciones **Reintentar** y **Volver al paddock**.
- Si el rendimiento cae, el juego reduce primero efectos secundarios como reflejos, sombras de alta calidad y densidad de partículas.
- La estabilidad de la conducción y la lectura de la pista tienen prioridad sobre los efectos visuales.
- Si se pierde el contexto gráfico, se intenta recuperar la escena y se ofrece reintentar sin borrar el progreso de temporada.

### Pantallas vacías

- **Temporada nueva:** calendario con solo el evento 1 disponible y un texto breve que invita a comenzar.
- **Sin resultados:** el panel de mejores tiempos muestra “Aún no hay resultados. Completa tu primera carrera”.
- **Sin mejor vuelta:** se oculta el dato en vez de mostrar un valor vacío o cero engañoso.
- **Sin conexión:** el juego base no requiere conexión continua después de cargar sus recursos. Si alguna función futura dependiera de red, debe fallar de forma aislada y no bloquear las carreras locales.

---

## 10. Controles

Los controles deben ser inmediatos y equivalentes en resultado entre escritorio y móvil. La dirección debe ser progresiva, no binaria; una pulsación corta produce un giro pequeño y mantenerla produce un giro mayor.

### Ordenador

| Acción | Control predeterminado |
|---|---|
| Acelerar | `W` o `↑` |
| Frenar | `S` o `↓` |
| Girar a la izquierda | `A` o `←` |
| Girar a la derecha | `D` o `→` |
| Pausar / reanudar menú | `Esc` |
| Cambiar cámara | `C` |
| Reiniciar desde pausa | Selección en el menú, no una tecla directa |

- Se admite teclado como control principal.
- Los botones alternativos de flechas y WASD deben funcionar a la vez.
- Mantener acelerador y dirección no debe impedir el uso de freno.
- No se exige ratón para conducir. El ratón sirve para navegar por menús.
- La interfaz debe mostrar los controles en el primer briefing y permitir consultarlos desde pausa.

### Móvil y tablet

Controles táctiles superpuestos en la zona inferior, con botones grandes y separados para evitar pulsaciones accidentales:

- **Acelerar:** zona/botón grande en la parte inferior derecha.
- **Frenar:** botón a la izquierda del acelerador, más pequeño pero claramente visible.
- **Girar:** zona de dirección en la mitad inferior izquierda; mantener a un lado inclina la moto progresivamente.
- **Pausa:** botón pequeño en la esquina superior derecha, fuera del alcance habitual de los pulgares durante la conducción.
- **Cámara:** disponible desde pausa, no como control permanente durante una curva.

Reglas táctiles:
- Los botones responden mientras se mantienen pulsados.
- Se admiten varias entradas simultáneas: acelerar y girar, frenar y girar, o acelerar y frenar con prioridad al freno.
- Soltar la pantalla detiene la entrada correspondiente de inmediato.
- No se depende de gestos de deslizamiento precisos para girar.
- Los controles deben adaptarse a orientación horizontal. La carrera se juega en **horizontal**; en vertical se muestra una invitación clara a girar el dispositivo.
- En dispositivos sin aceleración gráfica suficiente, se prioriza una versión visual reducida antes que controles que no respondan.

### Accesibilidad de controles

- Sensibilidad de dirección ajustable.
- Opción para invertir la posición de acelerador y freno en pantalla.
- Tamaño de botones táctiles: Normal o Grande.
- Indicaciones visuales además de sonidos para cuenta atrás, penalizaciones y última vuelta.
- No usar solo el color para comunicar estados: acompañar con texto o iconos.

---

## 11. Dirección visual

### Objetivo artístico

Un juego de motos con una presentación **deportiva, realista y premium**. Debe parecer una retransmisión de competición moderna, no un prototipo genérico ni un juego móvil infantil.

La calidad debe venir de la coherencia: buena silueta de moto, escala correcta, materiales creíbles, iluminación cuidada, circuitos legibles y una interfaz con jerarquía. Es preferible un circuito compacto muy bien presentado a escenarios enormes con poco detalle.

### Paleta de color

| Uso | Color | Código |
|---|---|---|
| Fondo principal / menús | Negro grafito | `#101418` |
| Paneles y superficies | Antracita | `#1B232B` |
| Superficie secundaria | Gris acero | `#303A43` |
| Texto principal | Blanco humo | `#F2F4F5` |
| Texto secundario | Gris frío | `#A7B1BA` |
| Color de competición | Naranja racing | `#FF5A36` |
| Acento técnico | Azul hielo | `#77C7E8` |
| Éxito / completado | Verde sobrio | `#83C99A` |
| Advertencia | Ámbar | `#F2B84B` |

El naranja racing identifica las acciones principales, el número del piloto y los detalles del equipo. No debe colorear todos los paneles. El azul hielo se reserva para datos secundarios o tecnología; el verde y el ámbar solo comunican estados.

### Tipografía

- **Titulares y números de carrera:** `Barlow Condensed` o una alternativa condensada de carácter deportivo, en pesos semibold/bold.
- **Interfaz, menús y textos largos:** `Inter`, con buena legibilidad en tamaños pequeños.
- **Datos numéricos:** cifras tabulares cuando sea posible para que cronómetros y posiciones no “salten” visualmente.
- Evitar tipografías futuristas difíciles de leer, fuentes de carreras excesivamente inclinadas y párrafos en mayúsculas.

### Materiales y escenarios 3D

- Moto: pintura con reflejo moderado, metal satinado en componentes mecánicos, goma con textura, cristal ligeramente tintado y frenos reconocibles.
- Asfalto: variación de rugosidad, marcas de neumáticos, líneas de pista y zonas de desgaste sin exageración.
- Entornos: vegetación, barreras, gradas, edificios y señalización con escala coherente.
- Iluminación: luz direccional clara, sombras suaves y reflejos controlados. La noche debe ser legible, no simplemente oscura.
- Cámara: vibración sutil ligada a la velocidad, nunca temblor constante que dificulte leer la pista.
- Efectos: polvo o spray muy moderados, partículas solo cuando aporten información o sensación física.

### Interfaz

- Estética de panel de competición: fondos oscuros, separadores finos, cifras grandes y acento naranja.
- Botones con estados claros: normal, hover, pulsado, deshabilitado y foco de teclado.
- Bordes discretos y radios moderados; evitar tarjetas excesivamente redondeadas de aspecto infantil.
- Transiciones breves y funcionales. No retrasar el acceso a la carrera con animaciones largas.
- En carrera, el HUD debe integrarse sin competir visualmente con la moto ni con el circuito.

### Referencias de dirección

Referencias de calidad y lenguaje visual, no modelos para copiar:

- **MotoGP**: lectura de competición, parrilla, señalización y sensación de evento deportivo.
- **Ride**: tratamiento visual de motos, circuitos y materiales.
- **Gran Turismo**: sobriedad de menús, jerarquía tipográfica y presentación premium del vehículo.
- **Retransmisiones de Superbikes**: información deportiva clara, tiempos, posiciones y ritmo de carrera.

La identidad APEX debe ser original. No copiar logotipos, diseños exactos de motos, decoraciones oficiales, interfaces ni circuitos reales reconocibles.

### Qué evitar visualmente

- Aspecto de plantilla, prototipo o juego de baja calidad.
- Colores saturados en todas las superficies, neón gratuito o estética cyberpunk.
- Moto con proporciones incorrectas, ruedas que no tocan el suelo o piloto separado del vehículo.
- Texturas borrosas repetidas, asfalto plano, sombras que parpadean y reflejos exagerados.
- HUD que tape la pista, texto diminuto o exceso de números.
- Menús recargados, botones genéricos sin jerarquía y animaciones lentas.
- Escenarios gigantes sin detalle, objetos flotantes o elementos decorativos que invadan el trazado.

---

## 12. Audio y respuesta sensorial

El sonido es parte fundamental de la velocidad y debe ayudar a entender lo que sucede.

- Motor con variación de tono según aceleración y velocidad.
- Sonido de frenada, neumáticos y paso por pianos, con volumen moderado.
- Efectos breves para cuenta atrás, cambio de vuelta, adelantamiento, penalización y bandera a cuadros.
- Música electrónica-rock instrumental o percusión deportiva, discreta durante la carrera y más presente en menús y presentación de la final.
- Mezcla que prioriza el motor y las señales importantes frente a la música.
- Ajustes independientes para música y efectos.
- Al silenciar el audio, toda la información importante continúa disponible visualmente.

---

## 13. Progresión, recompensas y persistencia

La recompensa principal es desbloquear la siguiente carrera y acercarse al campeonato. No hay economía compleja.

### Datos que se guardan

- Última carrera desbloqueada.
- Eventos terminados.
- Mejor posición en cada evento.
- Mejor tiempo personal y mejor vuelta, cuando existan datos válidos.
- Perfil de conducción, sensibilidad, cámara, calidad visual y volúmenes.
- Estado de la campaña: en curso, completada o campeón.

### Qué no se recompensa

- No hay monedas, cajas, micropagos ni recompensas aleatorias.
- No hay ventajas de rendimiento comprables.
- No hay mejoras que hagan imposible comparar los tiempos entre intentos.

### Repetición

Repetir una carrera sirve para mejorar el puesto, el tiempo y la medalla. Nunca elimina desbloqueos conseguidos. La pantalla de resultados compara el nuevo intento con el mejor anterior de forma sencilla: **Nuevo mejor resultado** o **Tu mejor marca sigue siendo X**.

---

## 14. Alcance de la primera versión

La primera versión debe entregar una experiencia completa de principio a fin, aunque sea pequeña.

### Incluye

- Un juego 3D en navegador, con Three.js como tecnología prevista para la escena 3D.
- Modo de un jugador.
- Una moto deportiva ficticia, la APEX R600.
- Un paddock 3D central.
- Diez carreras diferenciadas, con la décima como Campeonato Oficial.
- Siete rivales de IA por carrera.
- Conducción simcade con acelerador, freno, dirección e inclinación automática.
- Tres perfiles de dificultad/ayudas.
- Dos o tres cámaras, con cámara trasera predeterminada.
- Controles de teclado y táctiles.
- HUD, pausa, reinicio, resultados y calendario.
- Guardado local de progreso y ajustes.
- Ajustes básicos de audio, sensibilidad y calidad visual.
- Presentación visual coherente, optimizada para navegadores actuales.

### No incluye en la primera versión

- Multijugador, carreras en línea, salas privadas ni fantasmas de otros jugadores.
- Mundo abierto o conducción libre entre circuitos.
- Más motos, concesionario, compra de vehículos o selección de marcas reales.
- Mejoras mecánicas, piezas, tuning, árbol de habilidades o economía.
- Combustible, desgaste de neumáticos, daños persistentes, boxes o estrategia de pit stop.
- Cambio manual de marchas o embrague.
- Clima dinámico durante una carrera. Las condiciones visuales de cada evento son fijas.
- Editor de circuitos o creador de campeonatos.
- Modo contrarreloj independiente, desafíos diarios o pruebas secundarias.
- Historia con diálogos extensos, escenas cinemáticas largas o personajes con árbol narrativo.
- Clasificaciones globales, cuentas de usuario, nube o sincronización entre dispositivos.
- Tienda, anuncios, micropagos, pase de temporada o contenido de pago.
- Compatibilidad prometida con todos los móviles o navegadores antiguos. Se define un conjunto de navegadores modernos compatibles y se muestra un mensaje claro cuando el dispositivo no puede ejecutar el juego.

Estas exclusiones protegen el objetivo principal: conseguir que las diez carreras, la moto, los controles y la sensación de velocidad estén bien resueltos antes de ampliar el juego.

---

## 15. Requisitos de calidad percibida

El juego debe dar sensación de producto terminado, no de demostración técnica.

### Calidad visual

- La moto mantiene proporciones y posición coherentes durante toda la carrera.
- Las ruedas permanecen alineadas con el suelo y giran de forma visible.
- El piloto se inclina con la moto y mantiene una postura consistente.
- La pista se distingue claramente de las escapatorias y del decorado.
- Las sombras y reflejos no distraen ni parpadean.
- Los diez eventos son identificables por sus siluetas, iluminación y elementos ambientales.

### Calidad de conducción

- Los controles responden de inmediato.
- La moto no gira como un coche ni cambia de dirección de forma instantánea.
- Frenar, acelerar y abrirse en una curva produce consecuencias perceptibles.
- Los rivales son competitivos, pero no parecen hacer trampas.
- Una caída o salida de pista permite volver a jugar sin frustración excesiva.

### Calidad de interfaz

- La acción principal de cada pantalla es evidente.
- Toda acción destructiva —abandonar, reiniciar, borrar progreso— tiene confirmación.
- No hay botones que parezcan activos y no hagan nada.
- Los datos no disponibles se ocultan o se explican; nunca se muestran como errores o ceros engañosos.
- Los menús son utilizables con ratón, teclado y tacto.

### Rendimiento

- La calidad visual se adapta al dispositivo.
- La prioridad es mantener una tasa de imágenes estable y controles receptivos.
- En dispositivos modestos se reducen primero sombras, reflejos, partículas y distancia de detalle.
- No se reduce la legibilidad del circuito ni se altera la respuesta de los controles para ganar rendimiento.

---

## 16. Criterios de éxito del producto

La primera versión puede considerarse satisfactoria cuando:

1. Un jugador nuevo entiende cómo empezar sin instrucciones externas.
2. Puede terminar la primera carrera con teclado o controles táctiles.
3. Cada una de las diez carreras se distingue visualmente y presenta un reto reconocible.
4. Completar una carrera desbloquea correctamente la siguiente, incluso si el jugador no gana.
5. Reiniciar, abandonar, pausar y volver al juego no corrompe el progreso.
6. El jugador puede llegar a la carrera 10 y obtener el título de Campeón APEX al quedar primero.
7. El juego conserva el progreso local al cerrar y volver a abrir el navegador, siempre que el almacenamiento del navegador esté disponible.
8. La moto, las pistas, la interfaz y el audio transmiten una misma identidad visual y sonora.

### Indicadores recomendados para pruebas

- Porcentaje de jugadores que completan la carrera 1.
- Porcentaje que llega a la carrera 5 y a la carrera 10.
- Número medio de intentos por carrera.
- Abandonos durante la primera carrera.
- Diferencia de finalización entre teclado y controles táctiles.
- Problemas de rendimiento por tipo de dispositivo.

Estos indicadores se pueden medir en pruebas de usuario. No es necesario añadir analítica remota ni cuentas en la primera versión.

---

## 17. Decisiones cerradas para evitar ambigüedades

Para que el diseño pueda pasar a producción sin reabrir decisiones básicas, se establecen estas elecciones:

- El juego es **de navegador**, no una aplicación nativa.
- Es un juego **3D de carreras**, no un mundo abierto.
- El estilo de conducción es **simcade realista**, no simulación profesional estricta ni arcade de fantasía.
- Hay **una sola moto equilibrada** en la primera versión.
- Cada carrera tiene **ocho participantes en total**: el jugador y siete rivales.
- La temporada contiene **exactamente diez carreras**.
- La carrera 10 es una **única Gran Final oficial de cinco vueltas**; ganar esa carrera concede el título.
- Las primeras nueve carreras preparan al jugador y desbloquean la siguiente al completarse, sin exigir victoria.
- Los eventos ya desbloqueados se pueden repetir.
- La progresión se guarda localmente; no hay cuenta ni nube.
- El juego se diseña para **ordenador y móvil en horizontal**.
- La calidad visual se adapta al hardware; la respuesta de la moto siempre tiene prioridad.
- No se añaden sistemas secundarios que compitan con el objetivo de terminar y ganar el campeonato.

---

## 18. Resumen final

**APEX RIDER — Camino al Campeonato** es una experiencia compacta de carreras de motos en 3D, con estética profesional y conducción accesible. El jugador llega al paddock con una APEX R600, compite en nueve eventos cada vez más exigentes y se gana un puesto en la décima carrera: el Campeonato Oficial.

La primera versión no intenta ser el juego de motos más grande. Busca hacer muy bien una promesa concreta: que cada curva se sienta, cada carrera tenga personalidad y cruzar primero la meta de la Gran Final sea una recompensa merecida.
