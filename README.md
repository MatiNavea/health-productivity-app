# Día — Salud y productividad

App web instalable (PWA) para iPhone, con cuatro módulos:

- **Tareas del día**: las pendientes se mantienen visibles hasta que las completes.
- **Hábitos diarios**: checklist con racha de días seguidos 🔥.
- **Pomodoro / foco**: temporizador de foco y descanso, más un registro de minutos por día.
- **Salud**: agua, horas de sueño y ánimo, con gráficos de los últimos 7 días.

Los datos se guardan solo en el teléfono (localStorage). Desde Ajustes ⚙︎ puedes exportar e importar un respaldo en JSON.

## Publicar con GitHub Pages

1. Sube estos archivos a la rama `main` del repositorio.
2. En GitHub, entra a **Settings → Pages → Build and deployment**, elige *Deploy from a branch*, rama `main`, carpeta `/ (root)` y guarda.
3. En uno o dos minutos la app queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Instalar en el iPhone

1. Abre el link en **Safari**.
2. Toca **Compartir → Agregar a inicio**.
3. Ábrela desde el ícono: se ve a pantalla completa y funciona sin conexión.

## Actualizar

Edita los archivos y súbelos. Si el iPhone sigue mostrando la versión anterior, cambia `CACHE = 'dia-v1'` por `'dia-v2'` en `sw.js`.

## Estructura

```
index.html      estructura de la app
style.css       estilos (modo claro y oscuro automáticos)
app.js          lógica y almacenamiento
sw.js           service worker (funcionamiento sin conexión)
manifest.json   datos para instalarla como app
icons/          íconos
```
