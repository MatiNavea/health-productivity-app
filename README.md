# Phi Tasks

<img src="icons/logo.svg" width="96" alt="Ícono de Phi Tasks">

Parte de las apps de matinavea-lab, nombradas por tipos de porfiroclasto. El símbolo es un porfiroclasto tipo phi: un clasto sin colas, con la foliación rodeándolo de forma simétrica; un centro estable en medio del flujo del día.

App web instalable (PWA) para iPhone, con tema oscuro y cuatro pestañas:

- **Tasks**: calendario semanal o mensual; tareas por día con subtareas, etiquetas con color, tiempo estimado, hora estimada de término y vista por horario; prioridad arrastrando (mantener presionado) y borrar deslizando a la izquierda, con opción de deshacer; tareas recurrentes; bandeja sin fecha; jornada laboral (iniciar/terminar); botón "Hacer pomodoro para esta tarea" con comparación estimado vs real; mensajes de ánimo; 
- **Focus**: foco de la semana arriba; pomodoro asociado a una tarea; mezclador de sonidos combinables con grabaciones reales (lluvia, tormenta, mar, río, viento, fogata, cafetería, biblioteca, teclado; ver CREDITS.md) y ruido marrón y música de YouTube (Lofi Girl, piano, video de estudio o tu propio link).
- **Habits**: hábitos por momento del día; cada día, algunos días o N veces por semana; con meta y unidad (ej. 8 vasos, cada toque suma 1); racha y registro de 14 días; recordatorio (aviso en la app y evento repetitivo para el calendario del iPhone). Mantén presionado un hábito para editarlo.
- **Health**: agua, sueño y ánimo, con gráficos de los últimos 7 días.
- **Summary**: resumen de la semana comparado con la anterior, tendencia de foco y jornada de las últimas 8 semanas, y un calendario del mes por cada hábito, la meta de agua, sueño de 7 h o más, buen ánimo y días con foco (se desliza hacia el lado), con los días cumplidos pintados y la racha; debajo, tareas hechas, foco, jornada, tiempo por etiqueta y detalle de cada día.

El **Reporte del día** (en el menú lateral) resume jornada, foco, tareas, hábitos y salud, y se puede compartir o copiar. La primera vez, un asistente pregunta tu nombre, a qué te dedicas (y sugiere etiquetas), tu horario y días de trabajo, y tus metas; se puede editar después en **Perfil**. Desde el menú lateral (☰ o deslizando desde el borde izquierdo) se accede a todas las secciones y a los ajustes.

Paleta: Frost `#0E5B8B`, Heaven `#6EA1C0`, Snowflake `#F1F0EE`, Mountains `#346283`, The Gorge `#1E3743`, con modo claro y oscuro (automático o elegido en Ajustes).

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

## Goals: metas y desafíos

Una meta con plazo en días, pasos opcionales (que se pueden mandar a las tareas del día) y un pacto opcional: algo que harás o dejarás de hacer hasta lograrla, con registro diario y racha. Cada paso, día de pacto cumplido y meta lograda suma puntos y desbloquea logros que se acumulan en tu perfil; los niveles siguen la secuencia del metamorfismo progrado (Arcilla → Lutita → Pizarra → Filita → Esquisto → Anfibolita → Gneis → Migmatita → Granulita).
