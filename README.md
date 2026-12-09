# fōlio.

**Your personal workspace.** Un espacio personal para organizar estudios, proyectos, tareas y tiempo.
Aplicación web real (sin backend, sin dependencias, sin compilación) lista para publicar en GitHub Pages
y para instalar como app (PWA).

![Overview](docs/screenshots/01-overview.png)

<p>
  <img src="docs/screenshots/m1-overview.png" width="24%" alt="Overview en móvil">
  <img src="docs/screenshots/m2-planner.png" width="24%" alt="Weekly Planner en móvil">
  <img src="docs/screenshots/m3-subjects.png" width="24%" alt="Subjects en móvil">
  <img src="docs/screenshots/m4-timer.png" width="24%" alt="Cronómetro en móvil">
</p>

> Las capturas son de la aplicación en ejecución, rellenada con datos de ejemplo a través de sus propios
> formularios (`python3 tools/screenshots.py`). La aplicación publicada arranca vacía.

## Funcionalidades

- **Overview**: saludo según la hora local (Madrugando, Buenos días, Buenas tardes, Buenas noches, ¿Insomnio?), fecha, frase del día,
  horas de hoy / semana / mes, tareas completadas y pendientes, porcentaje, próxima entrega, progreso semanal,
  próximas tareas (editables desde el panel) y actividad reciente. Todo se calcula con tus datos.
- **Weekly Planner**: semana de lunes a domingo, navegación entre semanas, día actual destacado, crear / editar / eliminar / completar tareas,
  filtros (estado, materia, prioridad, búsqueda) y vista de todas las tareas (atrasadas, pendientes, completadas).
  Cada tarea guarda título, descripción, fecha, hora, materia, prioridad, estado, fecha límite y notas.
- **Subjects**: materias como carpetas de color, con ficha por secciones: resumen, temario, objetivos, apuntes, recursos y enlaces, entregas,
  debates, tareas, sesiones y revisiones. Progreso calculado y tiempo dedicado. Al eliminar una materia eliges si conservar sus tareas,
  sesiones y revisiones («Sin materia») o borrarlas: nunca quedan referencias rotas.
- **Statistics**: tiempo hoy / semana / mes / total, filtros por semana, mes, año y todo el periodo, evolución, distribución por materias,
  días más productivos y mapa de actividad. Con estados vacíos si aún no hay datos y vista en tabla accesible.
- **Tools**: cronómetro (iniciar, pausar, reanudar, finalizar, reiniciar), historial de sesiones editable, revisiones (pendientes e historial) y backup JSON.
- **Ajustes**: nombre, color del tema (6 opciones) y apariencia clara, oscura o automática.
- **PWA**: instalable y con funcionamiento básico sin conexión.

### El cronómetro no depende de intervalos
Se guardan la hora real de inicio, el instante en que se reanudó y el tiempo acumulado antes de cada pausa. El tiempo mostrado se reconstruye
con `Date.now()`, así que sigue siendo exacto con la pestaña en segundo plano, el dispositivo bloqueado o la página cerrada y reabierta.

## Tecnologías

HTML, CSS y JavaScript sin dependencias. El código está escrito en módulos ES (`js/*.js`) y se empaqueta en un único script clásico
(`js/app.bundle.js`, ya generado e incluido) para que funcione también abriendo `index.html` con doble clic. Almacenamiento en `localStorage`.
Iconos [Lucide](https://lucide.dev) (ISC) incluidos como SVG. Tipografías: Inter (incluida, licencia OFL) y Instrument Serif itálica
(se carga desde Google Fonts si hay conexión; si no, se usa Cardo, incluida). Las gráficas están dibujadas con HTML y CSS.

## Estructura

```
folio/
├── index.html            Página única (GitHub Pages sirve este archivo)
├── manifest.json         Configuración PWA
├── sw.js                 Service worker (caché y modo sin conexión)
├── robots.txt, sitemap.xml, .nojekyll
├── css/styles.css        Sistema visual: temas, modo oscuro, componentes, responsive
├── js/
│   ├── app.bundle.js     Paquete generado: es lo que carga index.html
│   ├── app.js            Arranque, navegación, tema, eventos (fuente)
│   ├── storage.js        Almacén central, validación y persistencia
│   ├── model.js          Reglas de negocio y consultas compartidas
│   ├── tasks.js · subjects.js · statistics.js · tools.js · timer.js · overview.js
│   ├── backup.js         Exportar, validar e importar copias
│   └── ui.js · icons.js · dates.js · config.js · quotes.js · boot.js
├── assets/
│   ├── logo/             Logotipos SVG/PNG (principal, horizontal, reducido, isotipo, descriptor; fondo claro y oscuro)
│   ├── icons/            Favicon (SVG, ICO, PNG), Apple Touch Icon 180, iconos 192 y 512 (+ maskable)
│   ├── images/           Ilustraciones de estados vacíos
│   ├── fonts/            Inter, Cardo y licencias
│   └── og-image.png      Imagen Open Graph 1200 × 630
├── docs/screenshots/     Capturas reales
├── tests/e2e.py          Pruebas de extremo a extremo (Playwright)
└── tools/                build.sh (genera el paquete JS), generadores de recursos y capturas, set_url.py
```

## Ejecutarlo en local

Puedes abrir `index.html` con doble clic: funciona sin servidor (el modo sin conexión y la instalación como app solo se activan al servirla por https o `localhost`). Para probarlo como en GitHub Pages:

```bash
cd folio
python3 -m http.server 8000      # o: npx serve
```

Abre <http://localhost:8000>. No hay nada que instalar.

### Si modificas el código
Edita los archivos de `js/` y regenera el paquete (necesita [esbuild](https://esbuild.github.io)): `sh tools/build.sh`. Sube después `js/app.bundle.js` junto con tus cambios.

## Publicarlo en GitHub Pages

1. Crea un repositorio público en GitHub (por ejemplo `folio`).
2. Sube **todo el contenido de esta carpeta** (incluido `.nojekyll`). Desde la web: *Add file → Upload files*; o con git:
   ```bash
   git init && git add . && git commit -m "fōlio."
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/folio.git
   git push -u origin main
   ```
3. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama **main**, carpeta **/ (root)** → *Save*.
4. En uno o dos minutos la URL aparece arriba en la misma pantalla: `https://TU-USUARIO.github.io/folio/`.
5. Opcional pero recomendable: ajusta las URL de los metadatos (Open Graph, canonical, sitemap) con
   `python3 tools/set_url.py TU-USUARIO` (o cambia `USUARIO` a mano en `index.html`, `robots.txt` y `sitemap.xml`) y vuelve a subir esos archivos.

Todas las rutas son relativas y el service worker usa su propio ámbito, de modo que funciona igual en `usuario.github.io/folio/` que en un dominio propio.

### Actualizar la aplicación
Sube los archivos modificados (mismo repositorio, misma rama); si tocaste `js/`, regenera antes `js/app.bundle.js`. Para que los dispositivos que ya la tienen instalada recojan los cambios,
incrementa `VERSION` en `sw.js` (por ejemplo `folio-v1.1.1`). El código se pide primero a la red, así que normalmente se actualiza solo.
Tus datos no se tocan: viven en el navegador, no en el repositorio.

## Persistencia y backups

- Los datos se guardan en el `localStorage` del navegador, en un único documento versionado, con validación y normalización al cargar
  (nunca quedan referencias a materias inexistentes). Si los datos están dañados, se conserva una copia antes de empezar de cero.
- **No hay sincronización entre dispositivos**: no existe servidor. Lo que guardas en un ordenador no aparece en tu móvil.
  Para moverlos, exporta un backup en Tools → Backup e impórtalo en el otro dispositivo.
- Exportar genera `folio-backup-AAAA-MM-DD-HHMM.json` con todo y sus relaciones. Importar valida el archivo (formato, versión, campos, identificadores),
  muestra qué contiene frente a lo que tienes, pide confirmación y guarda una instantánea de tus datos actuales para poder recuperarlos.
- Borrar los datos del navegador o usar navegación privada elimina los datos locales. Haz backups con regularidad.

## Pruebas

```bash
pip install playwright && playwright install chromium
python3 tests/e2e.py
```

La batería (141 comprobaciones) cubre: flujo materia → tarea → completar → sesión → estadísticas, ficha de materia, filtros, validaciones,
persistencia, pestañas simultáneas, backup (exportar, importar, archivos inválidos, restauración), cronómetro en segundo plano y con saltos de hora,
saludos por franja horaria, texto malicioso, diseño en 9 tamaños de pantalla (320 a 1440 px) con contenido largo, modales dentro del viewport,
carga de todos los recursos, manifest, instalabilidad, servicio sin conexión, apertura directa con doble clic (`file://`) y publicación desde la subruta `/folio/`.

## Limitaciones conocidas

- Sin sincronización ni cuentas; los datos son locales a cada navegador.
- iOS puede borrar datos de sitios web que no se usan durante semanas si la web no está instalada en la pantalla de inicio. Instálala y haz backups.
- El cronómetro cuenta tiempo real aunque cierres la página, pero no puede avisarte con una notificación (sin servidor).
- Instrument Serif se descarga de Google Fonts; sin conexión (o con bloqueadores) se muestra Cardo.
- Los apuntes son texto plano; no hay adjuntos de archivos.
- `robots.txt` solo es efectivo en la raíz de un dominio; bajo `usuario.github.io/folio/` los buscadores lo ignoran (es inofensivo).

## Licencias

Código del proyecto: elige la licencia que prefieras para tu repositorio. Inter y Cardo: SIL Open Font License (ver `assets/fonts`). Lucide: ISC.
