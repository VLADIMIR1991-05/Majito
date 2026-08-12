# 451: Quito en Llamas

Prototipo de deducción social para un jugador inspirado en los temas de *Fahrenheit 451*. La partida ocurre en una representación **estilizada y no cartográfica** del Centro Histórico de Quito.

El jugador controla a Montag, el supuesto “traidor” de la Brigada 451. Debe fingir inspecciones, rescatar tres libros y transmitir su memoria desde la ruta al Panecillo sin levantar suficiente sospecha para ser detenido.

## Sistemas jugables

- Mapa explorable inspirado en Plaza Grande, San Francisco, La Ronda, el Centro Histórico y el Panecillo.
- Cinco personajes con patrullas y observación de acciones clandestinas.
- Personajes animados al caminar, con orientación, balanceo de brazos y piernas, rebote y sombras dinámicas.
- Tres tareas públicas que construyen una coartada.
- Tres libros secretos y una transmisión final.
- Medidor de sospecha, cuenta regresiva, evidencia e interrogatorios.
- Decisiones durante la votación con resultados distintos según la coartada.
- Progreso persistente de la memoria de Quito mediante `localStorage`.
- Controles de teclado y táctiles.

## Ejecutar

```bash
python3 -m http.server 8000
```

Abre `http://localhost:8000`.

No requiere instalación de dependencias ni un proceso de compilación.

## Estructura del proyecto

- `index.html`: estructura de la interfaz y pantallas del juego.
- `styles.css`: presentación visual y adaptación a dispositivos móviles.
- `game.js`: mapa, reglas, personajes, controles y bucle de juego.
- `README.md`: documentación del prototipo.

## Controles

- **Moverse:** WASD o flechas.
- **Interactuar:** E, espacio o el botón contextual.
- **Tareas:** activa los números en orden ascendente.

## Nota de diseño

El prototipo toma como referencia el género de deducción social, pero utiliza personajes, interfaz, mapa, objetivos y terminología propios. No reproduce recursos visuales, sonidos ni mapas de otros juegos.
