#!/usr/bin/env python3
"""Genera las capturas del README usando la aplicación real.

Rellena la app a través de sus propios formularios (materias, tareas, sesiones, revisiones) y
captura las pantallas. Los datos son de ejemplo y solo existen en el navegador temporal de este script.
    python3 tools/screenshots.py
"""
import functools, http.server, shutil, socketserver, tempfile, threading
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "screenshots"
OUT.mkdir(parents=True, exist_ok=True)
tmp = Path(tempfile.mkdtemp())
shutil.copytree(ROOT, tmp / "folio", ignore=shutil.ignore_patterns(".git", "__pycache__", "tests", "docs"))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def log_message(self, *a): pass


class Server(socketserver.ThreadingTCPServer):
    daemon_threads = True
    allow_reuse_address = True


server = Server(("127.0.0.1", 0), functools.partial(Handler, directory=str(tmp)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_address[1]}/folio/"
today = date.today()
iso = lambda n: (today + timedelta(days=n)).isoformat()
modal = lambda page: page.locator("dialog.modal[open]").last


def go(page, route):
    page.goto(BASE + "#/" + route)
    page.wait_for_selector("html.ready")


def populate(page):
    subjects = [("Metodología de la investigación", "Dra. Ortega"), ("Dirección estratégica", "Prof. Salas"), ("Análisis de datos", "Dr. Vidal")]
    ids = []
    for name, teacher in subjects:
        go(page, "subjects")
        page.locator('.page-head [data-action="subject-new"]').click()
        modal(page).locator('[name="name"]').fill(name)
        modal(page).locator('[name="teacher"]').fill(teacher)
        modal(page).locator('[name="startDate"]').fill("2026-09-28")
        modal(page).locator('[name="endDate"]').fill("2027-06-30")
        modal(page).get_by_role("button", name="Crear materia").click()
        page.wait_for_selector(".subject-head")
        ids.append(page.url.split("/")[-1])
    for tab, items in (("temario", ["Diseño de un estudio", "Muestreo y variables", "Análisis cualitativo", "Redacción del informe"]), ("objetivos", ["Superar la evaluación continua"])):
        go(page, f"subjects/{ids[0]}/{tab}")
        for text in items:
            page.locator(".quick-add input").fill(text)
            page.locator(".quick-add input").press("Enter")
        page.locator('.tab-panel [data-action="item-toggle"]').first.click()
        if tab == "temario":
            page.locator('.tab-panel [data-action="item-toggle"]').nth(1).click()
    go(page, f"subjects/{ids[1]}/entregas")
    page.locator('.tab-panel [data-action="item-new"]').click()
    modal(page).locator('[name="title"]').fill("Caso práctico final")
    modal(page).locator('[name="dueDate"]').fill(iso(4))
    modal(page).get_by_role("button", name="Guardar").click()

    tasks = [("Leer el capítulo 3", 0, 0, "media", ""), ("Preparar el resumen del módulo", 0, 0, "alta", "09:30"), ("Ejercicios de regresión", 1, 2, "media", ""),
             ("Foro: caso práctico", 2, 1, "baja", "18:00"), ("Esquema de la propuesta", 3, 1, "alta", ""), ("Revisar bibliografía", -1, 0, "baja", ""),
             ("Entrega del cuestionario", -2, 2, "media", "")]
    for title, offset, subject, priority, time in tasks:
        go(page, "planner")
        page.locator('.page-head [data-action="task-new"]').click()
        m = modal(page)
        m.locator('[name="title"]').fill(title)
        m.locator('[name="date"]').fill(iso(offset))
        m.locator('[name="subjectId"]').select_option(ids[subject])
        m.locator("fieldset.segmented").first.get_by_text(priority.capitalize(), exact=True).click()
        if time:
            m.locator('[name="time"]').fill(time)
        m.get_by_role("button", name="Crear tarea").click()
    go(page, "planner")
    page.get_by_role("button", name="Todas las tareas").click()
    for title in ("Revisar bibliografía", "Entrega del cuestionario", "Leer el capítulo 3"):
        page.get_by_role("checkbox", name=f"Marcar como completada: {title}").click()

    sessions = [(-6, "10:00", "11:30", 90, 0, "Lectura de artículos"), (-5, "16:00", "17:00", 60, 1, "Repaso de apuntes"), (-4, "09:00", "11:00", 120, 2, "Ejercicios"),
                (-3, "18:00", "19:15", 75, 0, "Redacción"), (-2, "10:30", "12:00", 90, 1, "Preparación del caso"), (-1, "17:00", "19:00", 120, 2, "Práctica de R"),
                (-1, "08:00", "08:45", 45, 0, "Lectura"), (0, "08:00", "08:50", 50, 0, "Repaso del tema 2"), (-9, "11:00", "12:00", 60, 1, "Tutoría"), (-12, "16:00", "18:00", 120, 2, "Análisis")]
    for offset, start, end, minutes, subject, text in sessions:
        go(page, "tools/sessions")
        page.locator('main [data-action="session-new"]').first.click()
        m = modal(page)
        m.locator('[name="date"]').fill(iso(offset))
        m.locator('[name="startTime"]').fill(start)
        m.locator('[name="endTime"]').fill(end)
        m.locator('[name="minutes"]').fill(str(minutes))
        m.locator('[name="subjectId"]').select_option(ids[subject])
        m.locator('[name="description"]').fill(text)
        m.get_by_role("button", name="Guardar").click()
    go(page, "tools/reviews")
    page.locator('main [data-action="review-new"]').first.click()
    modal(page).locator('[name="title"]').fill("Supuestos de la regresión lineal")
    modal(page).locator('[name="subjectId"]').select_option(ids[2])
    modal(page).get_by_role("button", name="Guardar").click()
    return ids


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.5, locale="es-ES", timezone_id="Europe/Madrid")
    ctx.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="text/css", body=""))
    ctx.add_init_script("localStorage.setItem('folio.data.__init','1')")
    page = ctx.new_page()
    go(page, "overview")
    page.screenshot(path=OUT / "00-vacio.png")
    ids = populate(page)

    def shot(name, route, **kw):
        go(page, route)
        page.wait_for_timeout(1100)
        page.screenshot(path=OUT / f"{name}.png", **kw)

    shot("01-overview", "overview")
    go(page, "planner")
    page.get_by_role("button", name="Semana", exact=True).click()
    page.wait_for_timeout(1000)
    page.screenshot(path=OUT / "02-planner.png")
    shot("03-subjects", "subjects")
    shot("04-subject-detalle", f"subjects/{ids[0]}")
    shot("05-statistics", "statistics", full_page=True)
    go(page, "tools/timer")
    page.get_by_role("button", name="Iniciar").click()
    page.wait_for_timeout(2300)
    page.screenshot(path=OUT / "06-cronometro.png")
    page.get_by_role("button", name="Reiniciar").click()
    modal(page).get_by_role("button", name="Reiniciar").click()
    shot("07-sesiones", "tools/sessions")
    shot("08-backup", "tools/backup")
    go(page, "planner")
    page.locator('.page-head [data-action="task-new"]').click()
    page.wait_for_timeout(600)
    page.screenshot(path=OUT / "09-formulario.png")
    page.locator("dialog [data-close]").first.click()
    go(page, "overview")
    page.evaluate("document.documentElement.dataset.m='dark'")
    page.wait_for_timeout(500)
    page.screenshot(path=OUT / "10-oscuro.png")
    state = page.evaluate("localStorage.getItem('folio.data')")

    mobile = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="es-ES", timezone_id="Europe/Madrid")
    mobile.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="text/css", body=""))
    mobile.add_init_script(f"localStorage.setItem('folio.data', {__import__('json').dumps(state)})")
    m = mobile.new_page()
    for name, route in (("m1-overview", "overview"), ("m2-planner", "planner"), ("m3-subjects", "subjects"), ("m4-timer", "tools/timer")):
        go(m, route)
        m.wait_for_timeout(1100)
        m.screenshot(path=OUT / f"{name}.png")
    browser.close()
server.shutdown()
print("Capturas en", OUT)
