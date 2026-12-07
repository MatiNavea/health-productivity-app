# Día — Salud y productividad

App web instalable (PWA) para iPhone, con tema oscuro y cuatro pestañas:

- **Tasks**: calendario semanal o mensual; tareas por día con subtareas, tiempo estimado y prioridad (mantén presionada una tarea y arrástrala para reordenarla); botón "Hacer pomodoro para esta tarea"; mensajes de ánimo al completar; hábitos por momento del día (mañana, tarde, noche) con racha y registro de 14 días.
- **Focus**: pomodoro asociado a una tarea, con registro de minutos de foco por tarea y por día.
- **Health**: agua, sueño y ánimo, con gráficos de los últimos 7 días.
- **Summary**: calendario del mes en que cada día se colorea según cuánto cumpliste (tareas, hábitos y foco), más el detalle de cada día.

Desde el menú lateral (☰ o deslizando desde el borde izquierdo) se accede a todas las secciones y a los ajustes.

Paleta: Pearl `#F6F2EF`, Harbor `#B0C0CC`, Midnight `#363E4F`, Santorini `#D9DFE3`, Sea Green `#8EA39D`.

Los datos se guardan solo en el teléfono (localStorage). Desde Ajustes puedes exportar e importar un respaldo en JSON.

## Publicar con GitHub Pages

1. Sube estos archivos a la rama `main` del repositorio.
2. En GitHub, entra a **Settings → Pages → Build and deployment**, elige *Deploy from a branch*, rama `main`, carpeta `/ (root)` y guarda.
3. En uno o dos minutos la app queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Instalar en el iPhone

1. Abre el link en **Safari**.
2. Toca **Compartir → Agregar a inicio**.
3. Ábrela desde el ícono: se ve a pantalla completa y funciona sin conexión.

## Actualizar

Edita los archivos y súbelos. Si el iPhone sigue mostrando la versión anterior, sube el número en `CACHE = 'dia-v2'` en `sw.js`.

## Estructura

```
index.html      estructura de la app
style.css       estilos (modo claro y oscuro automáticos)
app.js          lógica y almacenamiento
sw.js           service worker (funcionamiento sin conexión)
manifest.json   datos para instalarla como app
icons/          íconos
```
