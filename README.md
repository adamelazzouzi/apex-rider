# APEX RIDER — v1.0

Juego 3D de carreras de motos para navegador (ordenador y móvil en horizontal), desarrollado con **Three.js**, **React**, **TypeScript**, **Vite** y **Web Audio API**.

> **Diez carreras. Una moto (APEX R600). Un campeonato que ganarte.**

Todos los modelos 3D, texturas (Canvas), tipografías locales (`@fontsource`), efectos de sonido y música instrumental se generan o incluyen localmente. No requiere backend, claves de API, cuentas ni conexión continua tras la carga inicial.

---

## Cómo jugar

- **Objetivo:** avanzar por las 10 carreras del calendario de temporada. Terminar un evento en cualquier puesto desbloquea el siguiente. Ganar el evento **#10 Campeonato Oficial — Gran Final** otorga el título permanente de **Campeón APEX**.
- **Ordenador:**
  - `W` o `↑`: acelerar
  - `S` o `↓`: frenar (tiene prioridad sobre acelerar)
  - `A` / `D` o `←` / `→`: girar e inclinar progresivamente
  - `C`: cambiar cámara (`Trasera` / `Depósito`)
  - `Esc`: pausa / cerrar menús
  - `Enter` / `Espacio` (en la intro de la Gran Final): saltar presentación
- **Móvil y tablet (horizontal):**
  - Mitad inferior izquierda: botones de dirección (izquierda / derecha)
  - Mitad inferior derecha: freno y acelerador (invertibles desde **Ajustes**)
  - Esquina superior derecha: pausa
  - Tamaño de botones táctiles configurable (`Normal` / `Grande`)
- **Ayudas de conducción** (en **Ajustes** o **Garaje**):
  - **Asistido:** trazada siempre visible, aviso de frenada temprano, rivales × `0,93`.
  - **Estándar (por defecto):** trazada opcional, aviso de frenada discreto, rivales × `1,00`.
  - **Experto:** sin trazada ni aviso de frenada, rivales × `1,03`.
- **Audio y calidad:** volúmenes independientes (**General**, **Música**, **Efectos**) y calidad visual (**Automática**, **Alta**, **Baja**). El audio se activa tras la primera interacción y se silencia en pausa o segundo plano.
- **Guardado local:** progreso y ajustes se almacenan en `localStorage` bajo la clave `apexrider.save.v1`.

---

## Cómo ejecutar y probar en local

Requisitos: **Node.js 20+** y **npm**.

```bash
npm install
npm run dev      # Servidor de desarrollo en http://localhost:3000
npm run lint     # Verificación de tipos estrictos (tsc --noEmit)
npm test         # Pruebas unitarias de lógica pura (Vitest)
npm run build    # Compilación estática en dist/
npm run preview  # Vista previa de la compilación de producción
```

---

## Cómo medir el rendimiento

Objetivo de referencia: **60 fps** en ordenador normal y **30 fps o más** en móvil de gama media (no se garantiza en todos los dispositivos antiguos o renderizado por software).

1. **Contador FPS integrado (modo pruebas):** abre **Créditos** y pulsa **5 veces** sobre el número de versión (`v1.0.0`). Aparecerá un indicador superior con los **FPS reales** en tiempo real (en modo pruebas no se guarda progreso).
2. **Draw calls, triángulos y nivel de calidad:** abre DevTools del navegador y consulta en consola:
   ```js
   ({
     fps: document.body.dataset.qualityTier,
     drawCalls: document.body.dataset.drawCalls,
     triangles: document.body.dataset.triangles,
   })
   ```
3. **Escalado automático:** en modo **Automática**, si los FPS sostenidos caen por debajo del umbral durante 2 s en carrera activa, el motor reduce progresivamente en este orden: **reflejos → sombras → partículas → distancia de detalle → resolución**. Nunca modifica las físicas ni los controles.
4. **Perfilado GPU:** utiliza la pestaña *Performance* de Chrome DevTools o `about:tracing` en dispositivo real (en headless / SwiftShader los FPS no representan una GPU física).

---

## Cómo publicar como web estática (incluido subcarpeta / GitHub Pages)

El proyecto usa `base: './'` en `vite.config.ts`, por lo que la carpeta `dist/` generada funciona tanto en la raíz de un dominio como dentro de una subcarpeta (por ejemplo `https://tu-usuario.github.io/apex-rider/`), sin peticiones a terceros.

1. Compila el proyecto:
   ```bash
   npm run build
   ```
2. Comprueba que `dist/` contiene `index.html` y la carpeta `assets/` (con JS, CSS y tipografías `.woff2` locales).
3. **Subida manual:**
   - **GitHub Pages (rama `gh-pages`):** sube el contenido de `dist/` a una rama `gh-pages` (o a la carpeta `docs/` de tu rama principal si la configuras en *Settings → Pages → Deploy from a branch*). No se incluyen workflows automáticos en `.github/`.
   - **Netlify / Cloudflare Pages / servidor estático:** publica directamente el directorio `dist/` sin reglas de reescritura de rutas (la app no requiere enrutador de servidor).
4. **Comprobar en subcarpeta en local:**
   ```bash
   npx vite preview --base=/apex-rider/
   ```
   y verifica en la pestaña *Red* (Network) que todas las peticiones apuntan al mismo origen (`200 OK`, cero dominios externos).

---

## Estructura del proyecto

```text
src/
  game/
    audio/      # Motor tetracilíndrico, SFX, música synth-rock (Web Audio)
    camera/     # Cámaras trasera, depósito y barrido de Gran Final
    core/       # Bucle principal, simulación y configuración ajustable
    input/      # Teclado y multitáctil
    physics/    # Físicas simcade, colisiones y rebufo
    race/       # Parrilla, vueltas, checkpoints, resultados
    render/     # Escena Three.js, moto fusionada, escenarios instanciados, calidad
    rivals/     # IA de rivales con personalidades y errores
    track/      # Splines Catmull-Rom y trazada ideal
  ui/
    components/ # Componentes reutilizables
    hud/        # HUD de carrera y controles táctiles
    screens/    # Pantallas completas (portada, paddock, briefing, ajustes, créditos...)
    strings.ts  # Todos los textos visibles en español
  data/         # 10 circuitos, temas visuales y perfiles de rivales
  storage/      # Persistencia segura en localStorage (apexrider.save.v1)
  styles/       # Variables de color, tipografía y accesibilidad
tests/          # Pruebas unitarias Vitest
```

---

## Licencias y herramientas

- Three.js (MIT) · React & React DOM (MIT) · TypeScript (Apache-2.0) · Vite (MIT) · Tailwind CSS (MIT) · Lucide Icons (ISC) · Vitest (MIT)
- Tipografías locales: `@fontsource/barlow-condensed` y `@fontsource/inter` (SIL OFL 1.1)
- Audio procedural: Web Audio API (nativo del navegador)
