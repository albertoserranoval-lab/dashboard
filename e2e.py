#!/usr/bin/env python3
"""Pruebas de extremo a extremo de fōlio.

    pip install playwright && playwright install chromium
    python3 tests/e2e.py

Copia el proyecto a una carpeta temporal y lo sirve bajo /folio/ (como GitHub Pages).
"""
import functools, http.server, json, shutil, socketserver, sys, tempfile, threading, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
TMP = Path(tempfile.mkdtemp())
shutil.copytree(ROOT, TMP / "folio", ignore=shutil.ignore_patterns(".git", "__pycache__"))
REQUESTS = []


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".woff": "font/woff"}

    def log_message(self, *args):
        pass

    def send_response(self, code, message=None):
        REQUESTS.append((code, self.path))
        super().send_response(code, message)


class Server(socketserver.ThreadingTCPServer):
    daemon_threads = True
    allow_reuse_address = True


def serve(port=0):
    srv = Server(("127.0.0.1", port), functools.partial(Handler, directory=str(TMP)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


server = serve()
BASE = f"http://127.0.0.1:{server.server_address[1]}/folio/"
RESULTS, ERRORS = [], []


def check(name, condition, detail=""):
    RESULTS.append((bool(condition), name, detail))
    print(("  ok   " if condition else "  FAIL ") + name + (f"  [{detail}]" if detail and not condition else ""))


def new_context(browser, **kw):
    options = dict(viewport={"width": 1440, "height": 900}, timezone_id="Europe/Madrid", locale="es-ES", accept_downloads=True)
    options.update(kw)
    ctx = browser.new_context(**options)
    # La tipografía serif opcional viene de Google Fonts: en las pruebas se sustituye por una hoja vacía.
    ctx.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="text/css", body=""))
    return ctx


def watch(page):
    page.on("pageerror", lambda e: ERRORS.append(f"pageerror: {e}"))
    page.on("console", lambda m: ERRORS.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("response", lambda r: ERRORS.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
    return page


def go(page, route=""):
    page.goto(BASE + (f"#/{route}" if route else ""))
    page.wait_for_selector("html.ready")


def data(page):
    return page.evaluate("JSON.parse(localStorage.getItem('folio.data') || 'null')")


def modal(page):
    return page.locator("dialog.modal[open]").last


def stat(page, testid):
    return page.get_by_test_id(testid).inner_text()


def no_dangling(state):
    ids = {s["id"] for s in state["subjects"]}
    refs = [i["subjectId"] for k in ("tasks", "sessions", "reviews") for i in state[k]] + [state["timer"]["subjectId"]]
    return all(r is None or r in ids for r in refs)


def create_subject(page, name, teacher=""):
    go(page, "subjects")
    page.locator('.page-head [data-action="subject-new"]').click()
    modal(page).locator('[name="name"]').fill(name)
    modal(page).locator('[name="teacher"]').fill(teacher)
    modal(page).get_by_role("button", name="Crear materia").click()
    page.wait_for_selector(".subject-head")
    return page.url.split("/")[-1]


def create_task(page, title, subject_id=None, **fields):
    go(page, "planner")
    page.locator('.page-head [data-action="task-new"]').click()
    m = modal(page)
    m.locator('[name="title"]').fill(title)
    if subject_id:
        m.locator('[name="subjectId"]').select_option(subject_id)
    for key, value in fields.items():
        m.locator(f'[name="{key}"]').fill(value)
    m.get_by_role("button", name="Crear tarea").click()
    expect(page.locator("dialog.modal")).to_have_count(0)


def core_flow(browser):
    print("\n1-3. Arranque y apartados")
    ctx = new_context(browser)
    page = watch(ctx.new_page())
    go(page)
    check("La aplicación arranca en la subruta /folio/", page.locator("h1").count() == 1)
    for route, title in [("overview", "Alberto"), ("planner", "Weekly Planner"), ("subjects", "Subjects"), ("statistics", "Statistics"), ("tools", "Tools")]:
        go(page, route)
        check(f"Apartado {route}", title in page.locator("main h1").inner_text())
    go(page, "statistics")
    check("Estadísticas vacías sin datos inventados", page.get_by_text("Aún no hay nada que medir").is_visible())

    print("\n4. Crear materia")
    sid = create_subject(page, "Materia de prueba", "Profesora de prueba")
    check("Materia guardada", [s["name"] for s in data(page)["subjects"]] == ["Materia de prueba"])
    go(page, "tools/timer")
    check("Aparece en el selector del cronómetro", page.locator(f'select[name="subjectId"] option[value="{sid}"]').count() == 1)
    go(page, "tools/reviews")
    page.locator('main [data-action="review-new"]').first.click()
    check("Aparece en el selector de revisiones", modal(page).locator(f'option[value="{sid}"]').count() == 1)
    modal(page).get_by_role("button", name="Cancelar").click()

    print("\n5. Crear tarea asociada")
    create_task(page, "Tarea de prueba", sid, time="10:30", deadline="2030-01-15", description="Descripción", notes="Notas")
    task = data(page)["tasks"][0]
    check("Tarea con materia, hora y fecha límite", task["subjectId"] == sid and task["time"] == "10:30" and task["deadline"] == "2030-01-15")
    check("Visible en el planificador", page.locator(".week .task-title", has_text="Tarea de prueba").count() == 1)
    go(page, "overview")
    check("Visible en Overview", page.locator("main .task-title", has_text="Tarea de prueba").count() == 1)
    check("Próxima entrega calculada", "Tarea de prueba" in page.locator(".next").inner_text())
    page.locator("main .task-main").first.click()
    modal(page).locator('[name="title"]').fill("Tarea de prueba editada")
    modal(page).get_by_role("button", name="Guardar cambios").click()
    check("Edición desde el panel", data(page)["tasks"][0]["title"] == "Tarea de prueba editada")

    print("\n6. Completar tarea")
    go(page, "statistics")
    before = (stat(page, "st-done"), stat(page, "st-pending"))
    go(page, "overview")
    page.locator('main [data-action="task-toggle"]').first.click()
    check("Tarea completada con fecha", data(page)["tasks"][0]["status"] == "completada" and data(page)["tasks"][0]["completedAt"])
    summary = page.locator("main .stats").inner_text()
    check("Overview actualizado (100 %)", "100 %" in summary, summary)
    go(page, "statistics")
    check("Estadísticas de tareas actualizadas", before == ("0", "1") and (stat(page, "st-done"), stat(page, "st-pending"), stat(page, "st-percent")) == ("1", "0", "100 %"))

    print("\n7-9. Sesión de estudio, estadísticas y materia")
    go(page, "tools/timer")
    page.locator('select[name="subjectId"]').select_option(sid)
    page.locator('[data-input="timer-desc"]').fill("Sesión de prueba")
    page.get_by_role("button", name="Iniciar").click()
    check("Indicador 'En marcha'", page.locator(".timer.is-running").count() == 1)
    page.wait_for_timeout(2200)
    page.get_by_role("button", name="Pausar").click()
    paused = page.locator(".clock").inner_text()
    page.wait_for_timeout(1300)
    check("Pausado no avanza", page.locator(".clock").inner_text() == paused and page.locator(".timer.is-paused").count() == 1, paused)
    page.get_by_role("button", name="Reanudar").click()
    page.wait_for_timeout(1100)
    page.get_by_role("button", name="Finalizar y guardar").click()
    session = data(page)["sessions"][0]
    check("Sesión guardada automáticamente", session["subjectId"] == sid and session["description"] == "Sesión de prueba" and 3 <= session["duration"] <= 4, str(session))
    check("La pausa no cuenta como estudio", (session["end"] - session["start"]) / 1000 > session["duration"] + 1)
    check("Cronómetro detenido y a cero", page.locator(".timer.is-idle").count() == 1 and page.locator(".clock").inner_text() == "00:00:00")

    page.get_by_role("button", name="Iniciar").click()
    page.get_by_role("button", name="Reiniciar").click()
    modal(page).get_by_role("button", name="Reiniciar").click()
    check("Reiniciar descarta sin guardar", len(data(page)["sessions"]) == 1 and data(page)["timer"]["status"] == "idle")

    go(page, "tools/sessions")
    page.locator('main [data-action="session-edit"]').click()
    m = modal(page)
    m.locator('[name="date"]').fill(page.evaluate("(()=>{const d=new Date(Date.now()-864e5*0);return d.toLocaleDateString('sv-SE')})()"))
    m.locator('[name="startTime"]').fill("00:00")
    m.locator('[name="endTime"]').fill("00:01")
    m.locator('[name="minutes"]').fill("5")
    m.get_by_role("button", name="Guardar").click()
    check("Validación: duración mayor que el intervalo", m.locator(".form-error").is_visible())
    m.locator('[name="minutes"]').fill("1")
    m.get_by_role("button", name="Guardar").click()
    check("Sesión editada (1 min)", data(page)["sessions"][0]["duration"] == 60)
    go(page, "statistics")
    values = [stat(page, f"st-{k}") for k in ("today", "week", "month", "total", "period")]
    check("Estadísticas de tiempo actualizadas", values == ["1 min"] * 5, str(values))
    check("Gráfico de evolución dibujado", page.locator(".chart button.col span[style*='height:0']").count() >= 6 and page.locator(".chart").count() == 2)
    check("Distribución por materias", "Materia de prueba" in page.locator(".hbars").inner_text())
    go(page, f"subjects/{sid}")
    check("Tiempo de la materia actualizado", page.get_by_test_id("subject-time").inner_text() == "1 min")
    go(page, f"subjects/{sid}/sesiones")
    check("Sesiones visibles en la ficha", page.locator("[data-session]").count() == 1)
    go(page, f"subjects/{sid}/tareas")
    check("Tareas visibles en la ficha", page.locator(".tab-panel .task").count() == 1)
    go(page, "statistics")
    for label in ("Mes", "Año", "Todo", "Semana"):
        page.get_by_role("button", name=label, exact=True).click()
        check(f"Filtro {label}", stat(page, "st-period") == "1 min")
    page.get_by_role("button", name="Periodo anterior").click()
    check("Periodo anterior sin datos muestra estado vacío", page.locator(".chart-empty").count() == 3 and stat(page, "st-period") == "0 min")
    go(page, "overview")
    check("Actividad reciente muestra la sesión", "Sesión de prueba" in page.locator(".activity").inner_text())

    print("\nFicha de materia")
    for tab, key in [("temario", "syllabus"), ("objetivos", "objectives")]:
        go(page, f"subjects/{sid}/{tab}")
        page.locator(".quick-add input").fill("Elemento de prueba")
        page.locator(".quick-add input").press("Enter")
        check(f"{tab}: añadir con Enter y conservar el foco", len(data(page)["subjects"][0][key]) == 1 and page.evaluate("document.activeElement.name") == "text")
        page.locator('.tab-panel [data-action="item-toggle"]').click()
        check(f"{tab}: completar", data(page)["subjects"][0][key][0]["done"])
    for tab, key, extra in [("apuntes", "notes", {"body": "Texto"}), ("recursos", "resources", {"url": "example.com/recurso"}), ("entregas", "deliveries", {"dueDate": "2030-02-01"}), ("debates", "debates", {"notes": "Ideas"})]:
        go(page, f"subjects/{sid}/{tab}")
        page.locator('.tab-panel [data-action="item-new"]').click()
        modal(page).locator('[name="title"]').fill(f"Prueba {tab}")
        for k, v in extra.items():
            modal(page).locator(f'[name="{k}"]').fill(v)
        modal(page).get_by_role("button", name="Guardar").click()
        check(f"{tab}: crear", len(data(page)["subjects"][0][key]) == 1)
        page.locator('.tab-panel [data-action="item-edit"]').click()
        modal(page).locator('[name="title"]').fill(f"Prueba {tab} editada")
        modal(page).get_by_role("button", name="Guardar").click()
        check(f"{tab}: editar", data(page)["subjects"][0][key][0]["title"].endswith("editada"))
    check("Enlace completado con https", data(page)["subjects"][0]["resources"][0]["url"] == "https://example.com/recurso")
    go(page, f"subjects/{sid}")
    check("Progreso calculado (3 de 5)", page.locator(".big").first.inner_text() == "60 %", page.locator(".big").first.inner_text())
    page.get_by_role("button", name="Editar", exact=True).click()
    modal(page).locator('.swatches label').nth(2).click()
    modal(page).locator('[name="startDate"]').fill("2026-10-01")
    modal(page).locator('[name="endDate"]').fill("2026-09-01")
    modal(page).get_by_role("button", name="Guardar cambios").click()
    check("Validación de fechas de materia", modal(page).locator(".form-error").is_visible())
    modal(page).locator('[name="endDate"]').fill("2027-06-30")
    modal(page).get_by_role("button", name="Guardar cambios").click()
    check("Color y fechas editados", data(page)["subjects"][0]["color"] == "#9CAF94" and data(page)["subjects"][0]["endDate"] == "2027-06-30")

    print("\nPlanificador y revisiones")
    create_task(page, "Segunda tarea", None)
    page.locator('[data-change="plan-status"]').select_option("completada")
    check("Filtro completadas", page.locator(".week .task").count() == 1)
    page.locator('[data-change="plan-status"]').select_option("abiertas")
    check("Filtro sin completar", page.locator(".week .task-title").all_inner_texts() == ["Segunda tarea"])
    page.locator('[data-change="plan-status"]').select_option("todas")
    page.locator('[data-input="plan-q"]').press_sequentially("segun")
    check("Búsqueda mantiene foco y filtra", page.locator(".week .task").count() == 1 and page.locator('[data-input="plan-q"]').input_value() == "segun")
    page.get_by_role("button", name="Quitar filtros").click()
    page.get_by_role("button", name="Semana siguiente").click()
    check("Navegar a otra semana", page.locator(".week .task").count() == 0)
    page.get_by_role("button", name="Hoy", exact=True).click()
    check("Volver a hoy, fecha destacada", page.locator(".day.is-today .task").count() == 2)
    page.get_by_role("button", name="Todas las tareas").click()
    page.get_by_role("button", name="Eliminar Segunda tarea").click()
    modal(page).get_by_role("button", name="Cancelar").click()
    check("Cancelar la eliminación conserva la tarea", len(data(page)["tasks"]) == 2)
    page.get_by_role("button", name="Eliminar Segunda tarea").click()
    modal(page).get_by_role("button", name="Eliminar").click()
    check("Eliminar tarea con confirmación", len(data(page)["tasks"]) == 1)
    page.locator('.page-head [data-action="task-new"]').click()
    modal(page).get_by_role("button", name="Crear tarea").click()
    check("Validación: título obligatorio", modal(page).locator(".form-error").is_visible())
    modal(page).locator('[name="title"]').fill("borrador")
    page.keyboard.press("Escape")
    check("Aviso antes de descartar cambios", page.get_by_text("¿Descartar los cambios?").is_visible())
    modal(page).get_by_role("button", name="Descartar").click()
    expect(page.locator("dialog")).to_have_count(0)

    go(page, "tools/reviews")
    page.locator('main [data-action="review-new"]').first.click()
    modal(page).locator('[name="title"]').fill("Repaso de prueba")
    modal(page).locator('[name="subjectId"]').select_option(sid)
    modal(page).get_by_role("button", name="Guardar").click()
    page.locator('main [data-action="review-toggle"]').click()
    page.get_by_role("button", name="Historial (1)").click()
    check("Revisión marcada y en el historial", data(page)["reviews"][0]["status"] == "revisado" and page.locator("[data-review]").count() == 1)

    print("\nContenido hostil")
    create_task(page, '<img src=x onerror="window.__xss=1">', None)
    go(page, "overview")
    check("El texto del usuario no se interpreta como HTML", page.evaluate("window.__xss === undefined") and page.locator("main img[src='x']").count() == 0)

    print("\n11. Persistencia")
    snapshot = data(page)
    page.reload(); page.wait_for_selector("html.ready")
    check("Datos intactos tras recargar", data(page) == snapshot)
    page.close()
    page = watch(ctx.new_page())
    go(page, "subjects")
    check("Datos intactos al cerrar y abrir", data(page) == snapshot and "Materia de prueba" in page.locator(".folders").inner_text())

    print("\nDos pestañas")
    other = watch(ctx.new_page())
    go(other, "tools/reviews")
    create_task(page, "Desde la primera pestaña", None)
    other.bring_to_front()
    other.locator('main [data-action="review-new"]').first.click()
    modal(other).locator('[name="title"]').fill("Desde la segunda pestaña")
    modal(other).get_by_role("button", name="Guardar").click()
    d = data(page)
    check("No se pisan los cambios entre pestañas", any(t["title"] == "Desde la primera pestaña" for t in d["tasks"]) and any(r["title"] == "Desde la segunda pestaña" for r in d["reviews"]))
    other.close()

    print("\n12. Backup")
    go(page, "tools/timer")
    page.locator('select[name="subjectId"]').select_option(sid)
    go(page, "tools/backup")
    with page.expect_download() as info:
        page.get_by_role("button", name="Descargar backup").click()
    backup_path = TMP / info.value.suggested_filename
    info.value.save_as(backup_path)
    exported = json.loads(backup_path.read_text())
    original = data(page)
    check("Exportación completa", exported["app"] == "folio" and all(exported["data"][k] == original[k] for k in ("subjects", "tasks", "sessions", "reviews", "timer")))

    fresh = new_context(browser)
    p2 = watch(fresh.new_page())
    go(p2, "tools/backup")
    for name, content in [("roto.json", "{no es json"), ("otro.json", '{"hola":1}'), ("incompleto.json", '{"app":"folio","schemaVersion":1,"data":{"tasks":[{}]}}'), ("futuro.json", '{"app":"folio","schemaVersion":99,"data":{}}')]:
        p2.locator('input[type="file"]').set_input_files(files=[{"name": name, "mimeType": "application/json", "buffer": content.encode()}])
        p2.wait_for_selector("main .form-error")
        check(f"Rechaza {name} sin tocar datos", data(p2) is None and p2.locator("dialog").count() == 0)
        go(p2, "overview"); go(p2, "tools/backup")
    p2.locator('input[type="file"]').set_input_files(str(backup_path))
    p2.wait_for_selector("dialog[open]")
    check("Pide confirmación antes de sobrescribir", data(p2) is None)
    modal(p2).get_by_role("button", name="Cancelar").click()
    check("Cancelar no modifica nada", data(p2) is None)
    p2.locator('input[type="file"]').set_input_files(str(backup_path))
    modal(p2).get_by_role("button", name="Reemplazar datos").click()
    restored = data(p2)
    check("Importación idéntica (datos y relaciones)", all(restored[k] == original[k] for k in ("subjects", "tasks", "sessions", "reviews", "timer")))
    p2.get_by_role("button", name="Recuperar ese estado").click()
    modal(p2).get_by_role("button", name="Recuperar").click()
    check("Se puede recuperar el estado anterior", data(p2)["tasks"] == [])
    orphan = json.loads(backup_path.read_text())
    orphan["data"]["subjects"] = []
    p2.locator('input[type="file"]').set_input_files(files=[{"name": "h.json", "mimeType": "application/json", "buffer": json.dumps(orphan).encode()}])
    check("Avisa de referencias huérfanas", "materias inexistentes" in modal(p2).inner_text())
    modal(p2).get_by_role("button", name="Reemplazar datos").click()
    check("Importar huérfanos no deja referencias rotas", no_dangling(data(p2)))
    fresh.close()

    print("\nEliminar materia")
    go(page, f"subjects/{sid}")
    page.get_by_role("button", name="Eliminar", exact=True).click()
    modal(page).get_by_role("button", name="Eliminar materia").click()
    page.wait_for_selector(".page-head h1:text('Subjects')")
    d = data(page)
    check("Conservar relaciones: sin referencias rotas", not d["subjects"] and d["sessions"] and d["tasks"] and no_dangling(d))
    go(page, f"subjects/{sid}")
    check("Enlace a materia borrada muestra aviso", page.get_by_text("Esta materia no existe").is_visible())
    sid2 = create_subject(page, "Para borrar")
    create_task(page, "Se borrará", sid2)
    go(page, f"subjects/{sid2}")
    page.get_by_role("button", name="Eliminar", exact=True).click()
    modal(page).locator('input[value="delete"]').check()
    modal(page).get_by_role("button", name="Eliminar materia").click()
    d = data(page)
    check("Eliminar en cascada", not any(t["title"] == "Se borrará" for t in d["tasks"]) and no_dangling(d))
    ctx.close()


def timer_background(browser):
    print("\n10. Cronómetro en segundo plano")
    ctx = new_context(browser)
    page = watch(ctx.new_page())
    go(page, "tools/timer")
    page.get_by_role("button", name="Iniciar").click()
    other = ctx.new_page(); other.goto("about:blank"); other.bring_to_front()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Page.setWebLifecycleState", {"state": "frozen"})
    time.sleep(4)
    cdp.send("Page.setWebLifecycleState", {"state": "active"})
    page.bring_to_front(); page.wait_for_timeout(400)
    clock = page.locator(".clock").inner_text()
    check("Pestaña oculta y congelada 4 s: tiempo correcto", clock in ("00:00:04", "00:00:05"), clock)
    page.close()
    time.sleep(2)
    page = watch(ctx.new_page()); go(page, "tools/timer")
    clock = page.locator(".clock").inner_text()
    check("Cerrar la página y volver: sigue contando", clock >= "00:00:06" and page.locator(".timer.is-running").count() == 1, clock)
    ctx.close()

    ctx = new_context(browser)
    page = watch(ctx.new_page())
    page.clock.install(time="2026-12-08T10:00:00+01:00")
    go(page, "tools/timer")
    page.get_by_role("button", name="Iniciar").click()
    page.clock.fast_forward("02:30:00")
    page.clock.run_for(500)
    clock = page.locator(".clock").inner_text()
    check("Salto de 2 h 30 min (dispositivo bloqueado)", clock.startswith("02:30:0"), clock)
    page.get_by_role("button", name="Finalizar y guardar").click()
    check("Duración guardada correcta", abs(data(page)["sessions"][0]["duration"] - 9000) <= 2)
    ctx.close()

    print("\nSaludo según la hora")
    cases = [("05:59", "¿Insomnio, Alberto?"), ("06:00", "Madrugando, Alberto"), ("08:59", "Madrugando, Alberto"), ("09:00", "Buenos días, Alberto"),
             ("13:59", "Buenos días, Alberto"), ("14:00", "Buenas tardes, Alberto"), ("20:59", "Buenas tardes, Alberto"),
             ("21:00", "Buenas noches, Alberto"), ("22:59", "Buenas noches, Alberto"), ("23:00", "¿Insomnio, Alberto?")]
    for hour, expected in cases:
        ctx = new_context(browser)
        page = watch(ctx.new_page())
        page.clock.set_fixed_time(f"2026-12-08T{hour}:00+01:00")
        go(page)
        got = " ".join(page.locator("main h1").inner_text().split())
        check(f"{hour} → {expected}", got == expected, got)
        ctx.close()


def layout(browser):
    print("\n13. Diseño en distintos tamaños (con contenido largo)")
    long = "Unapalabraextremadamentelargasinespacios" * 3
    now = int(time.time() * 1000)
    today = time.strftime("%Y-%m-%d")
    sub = {"id": "s1", "name": "Dirección estratégica y transformación digital de organizaciones " + long, "teacher": long, "color": "#D8AFC0",
           "deliveries": [{"id": "d1", "title": long, "dueDate": today, "notes": long}], "resources": [{"id": "r1", "title": long, "url": "https://example.com/" + long}],
           "notes": [{"id": "n1", "title": long, "body": long}], "syllabus": [{"id": "y1", "text": long}]}
    state = {"schemaVersion": 1, "settings": {"name": "Alberto"}, "subjects": [sub],
             "tasks": [{"id": f"t{i}", "title": long if i == 0 else f"Tarea {i}", "date": today, "time": "10:00", "subjectId": "s1", "priority": "alta", "status": "progreso", "deadline": today} for i in range(4)],
             "sessions": [{"id": "x1", "subjectId": "s1", "description": long, "start": now - 7200000, "end": now - 3600000, "duration": 3600}],
             "reviews": [{"id": "v1", "title": long, "description": long, "subjectId": "s1", "dueDate": today}], "timer": {}}
    routes = ["overview", "planner", "subjects", "statistics", "tools/timer", "tools/sessions", "tools/reviews", "tools/backup"] + [f"subjects/s1/{t}" for t in ("resumen", "temario", "apuntes", "recursos", "entregas", "tareas", "sesiones", "revisiones")]
    sizes = [(320, 640), (375, 667), (390, 844), (430, 932), (768, 1024), (1024, 768), (1180, 820), (1280, 800), (1440, 900)]
    for width, height in sizes:
        mobile = width < 700
        ctx = new_context(browser, viewport={"width": width, "height": height}, has_touch=mobile, is_mobile=mobile)
        ctx.add_init_script(f"if(!localStorage.getItem('folio.data'))localStorage.setItem('folio.data', {json.dumps(json.dumps(state))})")
        page = watch(ctx.new_page())
        bad = []
        overflow = """(() => { const W = document.documentElement.clientWidth; const out = [];
          if (document.documentElement.scrollWidth > W) out.push('scroll ' + document.documentElement.scrollWidth);
          for (const el of document.querySelectorAll('main *, #nav a, #nav *, dialog *')) { const r = el.getBoundingClientRect();
            if (r.width > 1 && !el.closest('.sr-only, .chips, .glow') && !el.classList.contains('glow') && getComputedStyle(el).position !== 'fixed' && (r.right > W + 1 || r.left < -1)) { out.push(el.tagName + '.' + el.className + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); break; } }
          return out; })()"""
        for route in routes:
            go(page, route)
            found = page.evaluate(overflow)
            if found:
                bad.append((route, found))
        check(f"{width}×{height}: sin scroll horizontal ni elementos fuera", not bad, str(bad[:3]))
        bad = []
        for route, selector in [("planner", '.page-head [data-action="task-new"]'), ("subjects", '.page-head [data-action="subject-new"]'), ("tools/sessions", 'main [data-action="session-new"]'), ("tools/reviews", 'main [data-action="review-new"]')]:
            go(page, route)
            page.locator(selector).first.click()
            page.wait_for_timeout(450)  # espera a que termine la animación de entrada
            box = modal(page).bounding_box()
            footer = modal(page).locator("button[type=submit]").bounding_box()
            if box["x"] < -1 or box["y"] < -1 or box["x"] + box["width"] > width + 1 or box["y"] + box["height"] > height + 1 or footer["y"] + footer["height"] > height + 1:
                bad.append((route, box))
            bad += [(route, f) for f in page.evaluate(overflow)]
            modal(page).locator("header [data-close]").click()
        check(f"{width}×{height}: modales dentro de la pantalla", not bad, str(bad[:3]))
        if mobile:
            go(page, "overview")
            small = page.evaluate("[...document.querySelectorAll('#nav a, main .btn, main .icon-btn, main .check')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect()).filter(r=>r.height<40).length")
            check(f"{width}×{height}: objetivos táctiles ≥ 40 px", small == 0, str(small))
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            nav = page.locator("#nav").bounding_box()
            last = page.locator("main > :last-child").bounding_box()
            check(f"{width}×{height}: la barra inferior no tapa el contenido", last["y"] + last["height"] <= nav["y"] + 1)
        ctx.close()


def publishing(browser):
    global server
    print("\n14-16. Rutas, recursos, manifest, PWA y subruta")
    ctx = new_context(browser)
    page = watch(ctx.new_page())
    go(page)
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    scope = page.evaluate("navigator.serviceWorker.getRegistration().then(r => r.scope)")
    check("Service worker con ámbito /folio/", scope == BASE, scope)
    cdp = ctx.new_cdp_session(page)
    manifest = cdp.send("Page.getAppManifest")
    check("Manifest sin errores", manifest["url"].endswith("/folio/manifest.json") and not manifest["errors"], str(manifest["errors"]))
    install = cdp.send("Page.getInstallabilityErrors")["installabilityErrors"]
    install = [e for e in install if e["errorId"] != "in-incognito"]
    check("Cumple requisitos de instalación (PWA)", not install, str(install))

    assets = [p.relative_to(ROOT).as_posix() for p in (ROOT / "assets").rglob("*") if p.is_file()]
    failed = page.evaluate("""async files => { const bad = [];
      for (const f of files) { const r = await fetch(f); if (!r.ok) bad.push(f + ' ' + r.status);
        else if (/\\.(png|svg|ico)$/.test(f)) { const i = new Image(); i.src = f; try { await i.decode(); } catch { bad.push(f + ' no decodifica'); } } }
      return bad; }""", assets)
    check(f"{len(assets)} recursos de /assets cargan", not failed, str(failed))
    sizes = page.evaluate("""async () => Promise.all([['assets/icons/apple-touch-icon.png',180,180],['assets/icons/icon-192.png',192,192],['assets/icons/icon-512.png',512,512],['assets/og-image.png',1200,630]]
      .map(async ([f,w,h]) => { const i = new Image(); i.src = f; await i.decode(); return i.naturalWidth === w && i.naturalHeight === h; }))""")
    check("Dimensiones de iconos y Open Graph", all(sizes))
    fonts = page.evaluate("Promise.all([document.fonts.load('500 16px Inter'), document.fonts.load('italic 16px Cardo')]).then(r => r.every(x => x.length > 0))")
    check("Fuentes propias cargadas", fonts)
    precache = page.evaluate("caches.keys().then(async k => (await (await caches.open(k[0])).keys()).length)")
    js_files = 2  # boot.js y app.bundle.js
    cached_js = page.evaluate("caches.keys().then(async k => (await (await caches.open(k[0])).keys()).filter(r => r.url.includes('/js/')).length)")
    check("Todo el código está precacheado", cached_js == js_files and precache >= 35, f"{cached_js}/{js_files}, {precache}")

    bad = [(c, p) for c, p in REQUESTS if c >= 400]
    check("Ninguna petición con error", not bad, str(bad[:5]))
    check("Todas las peticiones bajo /folio/", all(p.startswith("/folio") for c, p in REQUESTS))

    # Sin conexión: se apaga el servidor de verdad
    create_task(page, "Antes de quedarme sin red")
    port = server.server_address[1]
    server.shutdown(); server.server_close()
    ctx.set_offline(True)
    page.goto(BASE + "#/overview")
    page.reload(); page.wait_for_selector("html.ready")
    check("Sin conexión: la aplicación abre", "Antes de quedarme sin red" in page.locator("main").inner_text())
    for route in ("planner", "subjects", "statistics", "tools/timer"):
        go(page, route)
    create_task(page, "Creada sin red")
    check("Sin conexión: se puede trabajar", len(data(page)["tasks"]) == 2)
    ctx.set_offline(False)
    server = serve(port)
    ctx.close()


def from_file(browser):
    print("\nAbrir index.html con doble clic (file://, sin servidor)")
    ctx = new_context(browser)
    page = watch(ctx.new_page())
    page.goto((TMP / "folio" / "index.html").as_uri())
    page.wait_for_selector("html.ready")
    check("Arranca desde file://", "Alberto" in page.locator("main h1").inner_text())
    for route in ("planner", "subjects", "statistics", "tools/timer", "tools/backup"):
        page.goto((TMP / "folio" / "index.html").as_uri() + "#/" + route)
        check(f"file://: {route}", page.locator("main h1").count() == 1)
    page.goto((TMP / "folio" / "index.html").as_uri() + "#/planner")
    page.locator('.page-head [data-action="task-new"]').click()
    modal(page).locator('[name="title"]').fill("Tarea desde file")
    modal(page).get_by_role("button", name="Crear tarea").click()
    page.reload(); page.wait_for_selector("html.ready")
    check("file://: los datos persisten al recargar", "Tarea desde file" in page.locator("main").inner_text())
    ctx.close()


with sync_playwright() as p:
    browser = p.chromium.launch()
    try:
        for suite in (core_flow, timer_background, layout, from_file, publishing):
            try:
                suite(browser)
            except Exception:
                traceback.print_exc()
                check(f"La batería {suite.__name__} termina", False)
    finally:
        browser.close()
        server.shutdown()

print("\n2. Errores de JavaScript / consola / HTTP")
check("Sin errores ni avisos en consola", not ERRORS, "\n".join(dict.fromkeys(ERRORS)))
failed = [r for r in RESULTS if not r[0]]
print(f"\n{len(RESULTS) - len(failed)} de {len(RESULTS)} comprobaciones correctas")
sys.exit(1 if failed else 0)
