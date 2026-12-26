# Rebote

**Rebote** es un juego arcade en 2D en el que debes disparar a pelotas que rebotan por la cancha. Cada impacto divide la pelota en dos más pequeñas hasta un máximo de **tres divisiones** antes de desaparecer por completo, con 8 niveles contrarreloj, objetos *power-up* aleatorios y 14 logros desbloqueables.

## Pantalla principal

![Pantalla principal de Rebote](./docs/pantalla-principal.png)

## Objetivo

Despejar todas las pelotas de la cancha antes de que se agote el temporizador de cada nivel, evitando que toquen tu lanzador (tienes **3 vidas** por partida). A medida que avanzas a lo largo de los **8 niveles**, el tiempo límite se reduce progresivamente (de **50 s** en el Nivel 1 a **24 s** en el Nivel 8) y la velocidad de rebote aumenta.

Al completar niveles y encadenar rachas podrás sumar la mayor puntuación posible, batir tu récord personal y desbloquear los **14 logros** disponibles (guardados automáticamente en el navegador).

## Cómo se juega

### Regla de las tres divisiones

Cada pelota muestra puntos blancos en su interior que indican cuántas divisiones le quedan:

| Tamaño | Divisiones restantes | Puntos base | Resultado al impactar |
| --- | :---: | :---: | --- |
| **Grande** | 3 | +100 | Se divide en 2 medianas |
| **Mediana** | 2 | +200 | Se divide en 2 pequeñas |
| **Pequeña** | 1 | +350 | Se divide en 2 mínimas |
| **Mínima** | 0 | +500 | Desaparece |

### Controles

- **Ratón / Trackpad:** mueve para apuntar y haz clic (o mantén pulsado) para disparar.
- **Teclado:** `←` / `→` o `A` / `D` para desplazarse; `Espacio`, `↑` o `W` para disparar recto.
- **Pantalla táctil:** toca la cancha o usa los botones inferiores (*Izquierda*, *Disparar*, *Derecha*).
- **Atajos:** `P` o `Esc` para pausar/reanudar y `M` para silenciar o activar el sonido.

### Multiplicador y bonificaciones

- **Racha de impactos:** encadenar tiros sin fallar aumenta el multiplicador (`×1` hasta 2, `×2` desde 3, `×3` desde 6, `×4` desde 9 y `×5` desde 12). Un disparo fuera de la cancha o recibir daño reinicia la racha.
- **Bono de tiempo:** `+120 pts` por cada segundo sobrante al despejar el nivel.
- **Bono sin daño:** `+500 pts` por superar un nivel sin perder ninguna vida.

### Objetos *power-up*

Aparecen de forma aleatoria descendiendo desde la parte superior o al dividir pelotas. Puedes recogerlos tocándolos con el lanzador o disparándoles en el aire:

- **Reloj +6 s:** añade 6 segundos adicionales al reloj del nivel.
- **Puntos ×2:** duplica los puntos obtenidos durante 8 segundos (acumulable con la racha).
- **Disparo rápido:** aumenta la cadencia y los proyectiles simultáneos durante 7 segundos.
- **Escudo protector:** absorbe el próximo impacto de una pelota sin perder vida (hasta 12 segundos).

## Tecnologías utilizadas

- **React 19** y **TypeScript** para la interfaz, el estado del juego y la arquitectura modular.
- **HTML5 Canvas 2D** con bucle `requestAnimationFrame` para la física de rebotes, colisiones, partículas y animaciones.
- **Vite 8** como entorno de desarrollo y empaquetador.
- **Tailwind CSS 4** para el diseño responsivo y el sistema visual.
- **Web Audio API** para los efectos de sonido sintetizados en tiempo real (disparo, divisiones, rebotes, *power-ups* y logros).
- **Lucide React** para la iconografía funcional.
- **localStorage** para persistir récords, niveles desbloqueados, estadísticas y logros en el navegador.
- **Google Fonts** (`Bricolage Grotesque`, `DM Sans` y `JetBrains Mono`).

## Ejecución local

```bash
npm install
npm run dev
```

Para generar la compilación de producción:

```bash
npm run build
```
