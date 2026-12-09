(() => {
  // js/config.js
  var APP_VERSION = "1.0.0";
  var DEFAULT_NAME = "Alberto";
  var SUBJECT_COLORS = [
    { value: "#D8AFC0", name: "Blush" },
    { value: "#B4ADCB", name: "Lavanda" },
    { value: "#9CAF94", name: "Salvia" },
    { value: "#93A8BA", name: "Azul gris\xE1ceo" },
    { value: "#CDB591", name: "Arena" },
    { value: "#C69A8A", name: "Arcilla" },
    { value: "#8DB0AC", name: "Agua" },
    { value: "#8F8A82", name: "Grafito" }
  ];
  var NO_SUBJECT_COLOR = "#BDB7AD";
  var THEMES = {
    blush: { label: "Blush", tint: "#D8AFC0" },
    stone: { label: "Stone", tint: "#E9E5DF" },
    lavender: { label: "Lavanda", tint: "#B9A9D6" },
    sage: { label: "Salvia", tint: "#A9BFA3" },
    vanilla: { label: "Vainilla", tint: "#E8D6A0" },
    sky: { label: "Cielo", tint: "#A8C7DE" }
  };
  var MODES = { auto: "Autom\xE1tico", light: "Claro", dark: "Oscuro" };
  var PRIORITIES = { alta: "Alta", media: "Media", baja: "Baja" };
  var TASK_STATUS = { pendiente: "Pendiente", progreso: "En progreso", completada: "Completada" };
  var SUBJECT_STATUS = { activa: "Activa", pausada: "En pausa", finalizada: "Finalizada" };

  // js/dates.js
  var pad = (n) => String(n).padStart(2, "0");
  var isoDate = (d = /* @__PURE__ */ new Date()) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  };
  var isoTime = (ms) => {
    const x = new Date(ms);
    return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
  };
  var parseDate = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  var isValidDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(parseDate(s)) === s;
  var isValidTime = (s) => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  var addDays = (date2, n) => {
    const d = new Date(date2);
    d.setDate(d.getDate() + n);
    return d;
  };
  var weekStart = (date2 = /* @__PURE__ */ new Date()) => {
    const d = new Date(date2);
    d.setHours(0, 0, 0, 0);
    return addDays(d, -((d.getDay() + 6) % 7));
  };
  var dayDiff = (a, b) => Math.round((parseDate(a) - parseDate(b)) / 864e5);
  var fmt = (opts) => new Intl.DateTimeFormat("es-ES", opts);
  var LONG = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
  var MEDIUM = fmt({ day: "numeric", month: "short" });
  var FULL = fmt({ day: "numeric", month: "short", year: "numeric" });
  var WEEKDAY = fmt({ weekday: "long" });
  var MONTH = fmt({ month: "long", year: "numeric" });
  var MONTH_SHORT = fmt({ month: "short" });
  var asDate = (v) => typeof v === "string" ? parseDate(v) : new Date(v);
  var longDate = (v) => LONG.format(asDate(v));
  var fullDate = (v) => FULL.format(asDate(v));
  var weekdayName = (v) => WEEKDAY.format(asDate(v));
  var monthName = (v) => MONTH.format(asDate(v));
  var monthShort = (v) => MONTH_SHORT.format(asDate(v)).replace(".", "");
  var shortDate = (v) => {
    const d = asDate(v);
    return (d.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? MEDIUM : FULL).format(d);
  };
  var relativeDate = (iso) => {
    const diff = dayDiff(iso, isoDate());
    if (diff === 0) return "Hoy";
    if (diff === 1) return "Ma\xF1ana";
    if (diff === -1) return "Ayer";
    return shortDate(iso);
  };
  var capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function formatDuration(seconds) {
    const s = Math.max(0, Math.round(seconds));
    if (s === 0) return "0 min";
    if (s < 60) return `${s} s`;
    const h = Math.floor(s / 3600);
    const m = Math.floor(s % 3600 / 60);
    if (!h) return `${m} min`;
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  var formatClock = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1e3));
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`;
  };

  // js/storage.js
  var SCHEMA_VERSION = 1;
  var KEY = "folio.data";
  var SNAPSHOT_KEY = "folio.snapshot";
  var CORRUPT_KEY = "folio.corrupt";
  var uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  var emptyTimer = () => ({
    status: "idle",
    startedAt: null,
    runningSince: null,
    pausedAt: null,
    accumulatedMs: 0,
    subjectId: null,
    description: ""
  });
  var emptyState = () => ({
    schemaVersion: SCHEMA_VERSION,
    settings: { name: DEFAULT_NAME, lastBackupAt: null, theme: "blush", mode: "auto" },
    subjects: [],
    tasks: [],
    sessions: [],
    reviews: [],
    timer: emptyTimer()
  });
  var str = (v, max = 2e4) => typeof v === "string" ? v.slice(0, max) : "";
  var num = (v, fallback = null) => Number.isFinite(v) ? v : fallback;
  var date = (v) => isValidDate(v) ? v : "";
  var oneOf = (v, options, fallback) => Object.hasOwn(options, v) ? v : fallback;
  var list = (v) => Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
  function uniqueIds(items) {
    const seen = /* @__PURE__ */ new Set();
    return items.map((item) => {
      let id = typeof item.id === "string" && /^[\w-]{1,80}$/.test(item.id) ? item.id : uid();
      if (seen.has(id)) id = uid();
      seen.add(id);
      return { ...item, id };
    });
  }
  var checkItems = (v) => uniqueIds(list(v).map((i) => ({
    id: i.id,
    text: str(i.text, 500),
    done: !!i.done,
    doneAt: num(i.doneAt)
  })));
  var datedItems = (v) => uniqueIds(list(v).map((i) => ({
    id: i.id,
    title: str(i.title, 300),
    dueDate: date(i.dueDate),
    notes: str(i.notes),
    done: !!i.done,
    doneAt: num(i.doneAt)
  })));
  function normalize(raw2) {
    const now = Date.now();
    const subjects = uniqueIds(list(raw2.subjects).map((s) => ({
      id: s.id,
      name: str(s.name, 200) || "Sin nombre",
      teacher: str(s.teacher, 200),
      description: str(s.description),
      color: /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : SUBJECT_COLORS[0].value,
      startDate: date(s.startDate),
      endDate: date(s.endDate),
      status: oneOf(s.status, SUBJECT_STATUS, "activa"),
      objectives: checkItems(s.objectives),
      syllabus: checkItems(s.syllabus),
      notes: uniqueIds(list(s.notes).map((n) => ({
        id: n.id,
        title: str(n.title, 300),
        body: str(n.body, 2e5),
        createdAt: num(n.createdAt, now),
        updatedAt: num(n.updatedAt, now)
      }))),
      resources: uniqueIds(list(s.resources).map((r) => ({
        id: r.id,
        title: str(r.title, 300),
        url: str(r.url, 2e3),
        note: str(r.note, 2e3)
      }))),
      deliveries: datedItems(s.deliveries),
      debates: datedItems(s.debates),
      createdAt: num(s.createdAt, now)
    })));
    const ids = new Set(subjects.map((s) => s.id));
    const ref = (id) => ids.has(id) ? id : null;
    const tasks = uniqueIds(list(raw2.tasks).map((t2) => {
      const status = oneOf(t2.status, TASK_STATUS, "pendiente");
      return {
        id: t2.id,
        title: str(t2.title, 300) || "Sin t\xEDtulo",
        description: str(t2.description),
        date: date(t2.date) || isoDate(num(t2.createdAt, now)),
        time: isValidTime(t2.time) ? t2.time : "",
        subjectId: ref(t2.subjectId),
        priority: oneOf(t2.priority, PRIORITIES, "media"),
        status,
        deadline: date(t2.deadline),
        notes: str(t2.notes),
        createdAt: num(t2.createdAt, now),
        updatedAt: num(t2.updatedAt, now),
        completedAt: status === "completada" ? num(t2.completedAt, now) : null
      };
    }));
    const sessions = uniqueIds(list(raw2.sessions).filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && Number.isFinite(s.duration)).map((s) => ({
      id: s.id,
      subjectId: ref(s.subjectId),
      description: str(s.description, 2e3),
      start: s.start,
      end: Math.max(s.start, s.end),
      duration: Math.max(0, Math.round(s.duration))
    })));
    const reviews = uniqueIds(list(raw2.reviews).map((r) => {
      const status = r.status === "revisado" ? "revisado" : "pendiente";
      return {
        id: r.id,
        title: str(r.title, 300) || "Sin t\xEDtulo",
        description: str(r.description),
        subjectId: ref(r.subjectId),
        createdAt: num(r.createdAt, now),
        dueDate: date(r.dueDate),
        status,
        reviewedAt: status === "revisado" ? num(r.reviewedAt, now) : null
      };
    }));
    const t = raw2.timer && typeof raw2.timer === "object" ? raw2.timer : {};
    let timer = {
      status: ["idle", "running", "paused"].includes(t.status) ? t.status : "idle",
      startedAt: num(t.startedAt),
      runningSince: num(t.runningSince),
      pausedAt: num(t.pausedAt),
      accumulatedMs: Math.max(0, num(t.accumulatedMs, 0)),
      subjectId: ref(t.subjectId),
      description: str(t.description, 2e3)
    };
    if (timer.status !== "idle" && timer.startedAt === null || timer.status === "running" && timer.runningSince === null) {
      timer = { ...emptyTimer(), subjectId: timer.subjectId, description: timer.description };
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      settings: {
        name: str(raw2.settings?.name, 60) || DEFAULT_NAME,
        lastBackupAt: num(raw2.settings?.lastBackupAt),
        theme: oneOf(raw2.settings?.theme, THEMES, "blush"),
        mode: oneOf(raw2.settings?.mode, MODES, "auto")
      },
      subjects,
      tasks,
      sessions,
      reviews,
      timer
    };
  }
  var backend;
  var persistent = true;
  try {
    backend = window.localStorage;
    backend.setItem("folio.probe", "1");
    backend.removeItem("folio.probe");
  } catch (error) {
    if (!(backend && backend.length)) {
      const memory = /* @__PURE__ */ new Map();
      backend = {
        getItem: (k) => memory.get(k) ?? null,
        setItem: (k, v) => memory.set(k, String(v)),
        removeItem: (k) => memory.delete(k)
      };
      persistent = false;
    }
  }
  var state;
  var lastRaw = null;
  var locked = false;
  var listeners = /* @__PURE__ */ new Set();
  var issues = [];
  function load() {
    const raw2 = backend.getItem(KEY);
    lastRaw = raw2;
    if (raw2 === null) {
      state = emptyState();
      return;
    }
    try {
      const parsed = JSON.parse(raw2);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.tasks)) throw new Error("formato");
      if (parsed.schemaVersion > SCHEMA_VERSION) {
        locked = true;
        issues.push("Tus datos pertenecen a una versi\xF3n m\xE1s reciente de f\u014Dlio. Recarga la p\xE1gina para actualizar; mientras tanto no se guardar\xE1 nada.");
      }
      state = normalize(parsed);
    } catch {
      try {
        backend.setItem(`${CORRUPT_KEY}.${Date.now()}`, raw2);
        issues.push("Los datos guardados estaban da\xF1ados. Se ha conservado una copia en este navegador y la aplicaci\xF3n ha empezado vac\xEDa. Si tienes un backup, imp\xF3rtalo desde Tools.");
      } catch {
        locked = true;
        issues.push("Los datos guardados no se pueden leer y no hay espacio para apartarlos. No se sobrescribir\xE1n.");
      }
      state = emptyState();
    }
  }
  load();
  if (!persistent) {
    issues.push("Este navegador no permite guardar datos (\xBFnavegaci\xF3n privada?). Lo que hagas se perder\xE1 al cerrar.");
  }
  var notify = () => listeners.forEach((fn) => fn(state));
  var getState = () => state;
  var subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
  function write(next) {
    if (locked) throw new Error("Los datos est\xE1n en modo de solo lectura. Recarga la p\xE1gina.");
    const raw2 = JSON.stringify(next);
    try {
      backend.setItem(KEY, raw2);
    } catch {
      throw new Error("No se ha podido guardar: el almacenamiento del navegador est\xE1 lleno. Exporta un backup y libera espacio.");
    }
    lastRaw = raw2;
    state = next;
  }
  function refresh() {
    if (backend.getItem(KEY) !== lastRaw) {
      load();
      return true;
    }
    return false;
  }
  function commit(mutate, { silent = false } = {}) {
    refresh();
    const draft = structuredClone(state);
    const result = mutate(draft);
    write(draft);
    if (!silent) notify();
    return result;
  }
  function replaceAll(next) {
    refresh();
    try {
      backend.setItem(SNAPSHOT_KEY, JSON.stringify({ savedAt: Date.now(), data: state }));
    } catch {
      throw new Error("No hay espacio para conservar una copia de seguridad de los datos actuales. No se ha modificado nada.");
    }
    write(next);
    notify();
  }
  function readSnapshot() {
    try {
      const snap = JSON.parse(backend.getItem(SNAPSHOT_KEY));
      return snap?.data ? snap : null;
    } catch {
      return null;
    }
  }
  window.addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) {
      if (refresh()) notify();
    }
  });

  // js/icons.js
  var P = {
    overview: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>',
    settings: '<line x1="21" x2="14" y1="4" y2="4"></line><line x1="10" x2="3" y1="4" y2="4"></line><line x1="21" x2="12" y1="12" y2="12"></line><line x1="8" x2="3" y1="12" y2="12"></line><line x1="21" x2="16" y1="20" y2="20"></line><line x1="12" x2="3" y1="20" y2="20"></line><line x1="14" x2="14" y1="2" y2="6"></line><line x1="8" x2="8" y1="10" y2="14"></line><line x1="16" x2="16" y1="18" y2="22"></line>',
    sun: '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path>',
    planner: '<path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path><path d="M8 14h.01"></path><path d="M12 14h.01"></path><path d="M16 14h.01"></path><path d="M8 18h.01"></path><path d="M12 18h.01"></path><path d="M16 18h.01"></path>',
    subjects: '<path d="m16 6 4 14"></path><path d="M12 6v14"></path><path d="M8 8v12"></path><path d="M4 4v16"></path>',
    stats: '<line x1="18" x2="18" y1="20" y2="10"></line><line x1="12" x2="12" y1="20" y2="4"></line><line x1="6" x2="6" y1="20" y2="14"></line>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>',
    plus: '<path d="M5 12h14"></path><path d="M12 5v14"></path>',
    edit: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path><path d="m15 5 4 4"></path>',
    trash: '<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line>',
    check: '<path d="M20 6 9 17l-5-5"></path>',
    close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
    left: '<path d="m15 18-6-6 6-6"></path>',
    right: '<path d="m9 18 6-6-6-6"></path>',
    back: '<path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path>',
    play: '<polygon points="6 3 20 12 6 21 6 3"></polygon>',
    pause: '<rect x="14" y="4" width="4" height="16" rx="1"></rect><rect x="6" y="4" width="4" height="16" rx="1"></rect>',
    stop: '<rect width="18" height="18" x="3" y="3" rx="2"></rect>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path>',
    timer: '<line x1="10" x2="14" y1="2" y2="2"></line><line x1="12" x2="15" y1="14" y2="11"></line><circle cx="12" cy="14" r="8"></circle>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path>',
    review: '<path d="M12 21V7"></path><path d="m16 12 2 2 4-4"></path><path d="M22 6V4a1 1 0 0 0-1-1h-5a4 4 0 0 0-4 4 4 4 0 0 0-4-4H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6a1 1 0 0 0 1-1v-1.3"></path>',
    backup: '<rect width="20" height="5" x="2" y="3" rx="1"></rect><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"></path><path d="M10 12h4"></path>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" x2="12" y1="15" y2="3"></line>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" x2="12" y1="3" y2="15"></line>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" x2="12" y1="2" y2="15"></line>',
    search: '<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>',
    link: '<path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path>',
    info: '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" x2="4" y1="22" y2="15"></line>',
    clock: '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>',
    calendar: '<path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path>',
    undo: '<path d="M9 14 4 9l5-5"></path><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"></path>'
  };
  function iconSvg(name, size = 18) {
    return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ""}</svg>`;
  }

  // js/ui.js
  var Safe = class {
    constructor(value) {
      this.value = value;
    }
    toString() {
      return this.value;
    }
  };
  var ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
  var raw = (v) => new Safe(String(v));
  var interpolate = (v) => {
    if (v instanceof Safe) return v.value;
    if (Array.isArray(v)) return v.map(interpolate).join("");
    if (v === null || v === void 0 || v === false) return "";
    return escapeHtml(v);
  };
  var html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + s + (i < values.length ? interpolate(values[i]) : ""), ""));
  var icon = (name, size) => raw(iconSvg(name, size));
  var safeUrl = (url) => /^(https?:\/\/|mailto:)/i.test(url.trim()) ? url.trim() : "";
  var emptyState2 = ({ art, title, text, action }) => html`
  <div class="empty">
    ${art && html`<img src="assets/images/empty-${art}.svg" alt="" width="160" height="112">`}
    <h3>${title}</h3>
    ${text && html`<p>${text}</p>`}
    ${action}
  </div>`;
  var button = (label, action, { kind = "", ico, id, extra = "" } = {}) => html`
  <button type="button" class="btn ${kind}" data-action="${action}" ${id ? raw(`data-id="${escapeHtml(id)}"`) : ""} ${raw(extra)}>
    ${ico && icon(ico, 16)}<span>${label}</span></button>`;
  var addButton = (label, action, { id, extra = "" } = {}) => html`
  <button type="button" class="add" data-action="${action}" ${id ? raw(`data-id="${escapeHtml(id)}"`) : ""} ${raw(extra)} title="${label}">${icon("plus", 19)}<span>${label}</span></button>`;
  var iconButton = (label, action, ico, { id, kind = "" } = {}) => html`
  <button type="button" class="icon-btn ${kind}" data-action="${action}" ${id ? raw(`data-id="${escapeHtml(id)}"`) : ""} aria-label="${label}" title="${label}">${icon(ico, 17)}</button>`;
  var progressBar = (percent, label, color) => html`
  <div class="bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
    <span style="width:${percent}%${color ? `;background:${color}` : ""}"></span>
  </div>`;
  var dot = (color) => html`<span class="dot" style="background:${color}"></span>`;
  var field = (label, control, { hint, wide, half } = {}) => html`
  <label class="field ${wide ? "wide" : ""} ${half ? "half" : ""}">
    <span class="field-label">${label}</span>${control}
    ${hint && html`<span class="hint">${hint}</span>`}
  </label>`;
  var input = (name, value = "", { type = "text", required, max = 300, placeholder = required ? "Obligatorio" : "", extra = "" } = {}) => html`
  <input name="${name}" type="${type}" value="${value}" ${required ? "required" : ""} ${type === "text" || type === "url" ? raw(`maxlength="${max}"`) : ""} placeholder="${placeholder}" ${raw(extra)}>`;
  var textarea = (name, value = "", { rows = 3 } = {}) => html`<textarea name="${name}" rows="${rows}">${value}</textarea>`;
  var select = (name, value, options, extra = "") => html`
  <select name="${name}" ${raw(extra)}>
    ${Object.entries(options).map(([v, l]) => html`<option value="${v}" ${v === (value ?? "") ? "selected" : ""}>${l}</option>`)}
  </select>`;
  var subjectOptions = (noneLabel = "Sin materia") => ({
    "": noneLabel,
    ...Object.fromEntries([...getState().subjects].sort((a, b) => a.name.localeCompare(b.name, "es")).map((s) => [s.id, s.name]))
  });
  var segmented = (name, value, options, legend) => html`
  <fieldset class="field segmented">
    <legend class="field-label">${legend}</legend>
    <div>${Object.entries(options).map(([v, l]) => html`
      <label><input type="radio" name="${name}" value="${v}" ${v === value ? "checked" : ""}><span>${l}</span></label>`)}</div>
  </fieldset>`;
  var formValues = (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));
  function toast(message, type = "ok") {
    const open = [...document.querySelectorAll("dialog[open]")].pop();
    let region = document.getElementById("toasts");
    if (open) {
      region = open.querySelector(".toast-region");
      if (!region) {
        region = document.createElement("div");
        region.className = "toast-region";
        open.append(region);
      }
    }
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.setAttribute("role", type === "error" ? "alert" : "status");
    el.innerHTML = `${iconSvg(type === "error" ? "alert" : "check", 16)}<span>${escapeHtml(message)}</span>`;
    region.append(el);
    setTimeout(() => el.remove(), type === "error" ? 6e3 : 2800);
  }
  function attempt(fn, success) {
    try {
      const result = fn();
      if (success) toast(success);
      return result ?? true;
    } catch (error) {
      console.warn(error);
      toast(error.message || "Algo no ha funcionado.", "error");
      return false;
    }
  }
  function openModal({ title, body, submitLabel = "Guardar", cancelLabel = "Cancelar", onSubmit, onDelete, danger, extraActions, onMount, guard = true }) {
    const opener = document.activeElement;
    const dialog = document.createElement("dialog");
    const bar = !danger && !!onSubmit;
    dialog.className = `modal${bar ? "" : " sheet-footer"}`;
    dialog.setAttribute("aria-labelledby", "modal-title");
    dialog.innerHTML = String(html`
    <form novalidate>
      <header>
        ${bar ? html`<button type="button" class="lk" data-close>${cancelLabel}</button>
                 <h2 id="modal-title">${title}</h2>
                 <button type="submit" class="lk b">${submitLabel}</button>` : html`<h2 id="modal-title">${title}</h2>
                 <button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon("close")}</button>`}
      </header>
      <div class="modal-body">
        <p class="form-error" role="alert" hidden></p>
        ${body}
        ${bar && onDelete && html`<button type="button" class="btn form-delete" data-delete>${icon("trash", 16)}<span>Eliminar</span></button>`}
      </div>
      ${!bar && html`<footer>
        ${extraActions}
        <span class="spacer"></span>
        ${cancelLabel && html`<button type="button" class="btn ghost" data-close>${cancelLabel}</button>`}
        ${onSubmit && html`<button type="submit" class="btn ${danger ? "danger" : "primary"}">${submitLabel}</button>`}
      </footer>`}
    </form>`);
    document.body.append(dialog);
    const form = dialog.querySelector("form");
    let dirty = false;
    const close = () => {
      dialog.close();
      dialog.remove();
      if (opener?.isConnected) opener.focus();
      document.dispatchEvent(new CustomEvent("folio:modal-closed"));
    };
    const requestClose = async () => {
      if (guard && dirty && !await confirmDialog({
        title: "\xBFDescartar los cambios?",
        message: "Lo que has escrito no se guardar\xE1.",
        confirmLabel: "Descartar"
      })) return;
      close();
    };
    form.addEventListener("input", () => {
      dirty = true;
    });
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      requestClose();
    });
    dialog.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", requestClose));
    dialog.querySelector("[data-delete]")?.addEventListener("click", async () => {
      if (await onDelete()) close();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const errorBox = form.querySelector(".form-error");
      errorBox.hidden = true;
      const showError = (msg, el) => {
        errorBox.textContent = msg;
        errorBox.hidden = false;
        (el || errorBox).scrollIntoView({ block: "nearest" });
        el?.focus();
      };
      form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
      const invalid = [...form.elements].find((el) => el.willValidate && (!el.validity.valid || el.required && typeof el.value === "string" && !el.value.trim()));
      if (invalid) {
        invalid.setAttribute("aria-invalid", "true");
        const name = invalid.closest(".field")?.querySelector(".field-label")?.textContent || "campo";
        const missing = invalid.validity.valueMissing || !invalid.value.trim();
        showError(missing ? `Completa el campo \xAB${name}\xBB.` : `Revisa el campo \xAB${name}\xBB: el valor no es v\xE1lido.`, invalid);
        return;
      }
      try {
        const result = onSubmit?.(formValues(form), form);
        if (typeof result === "string") showError(result);
        else if (result !== false) close();
      } catch (error) {
        showError(error.message);
      }
    });
    dialog.showModal();
    onMount?.(dialog, close);
    const first = matchMedia("(pointer: fine)").matches ? dialog.querySelector(".modal-body input:not([type=radio]):not([type=file]), .modal-body textarea, .modal-body select") : dialog.querySelector("header [data-close]");
    first?.focus();
    return { dialog, close };
  }
  function confirmDialog({ title, message, confirmLabel = "Eliminar", danger = true }) {
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "modal confirm";
      dialog.setAttribute("role", "alertdialog");
      dialog.setAttribute("aria-labelledby", "confirm-title");
      dialog.innerHTML = String(html`
      <div class="confirm-body"><h2 id="confirm-title">${title}</h2><p>${message}</p></div>
      <footer><span class="spacer"></span>
        <button type="button" class="btn" data-no>Cancelar</button>
        <button type="button" class="btn ${danger ? "danger" : "primary"}" data-yes>${confirmLabel}</button>
      </footer>`);
      document.body.append(dialog);
      const done = (value) => {
        dialog.close();
        dialog.remove();
        resolve(value);
      };
      dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
        done(false);
      });
      dialog.querySelector("[data-no]").addEventListener("click", () => done(false));
      dialog.querySelector("[data-yes]").addEventListener("click", () => done(true));
      dialog.showModal();
      dialog.querySelector("[data-no]").focus();
    });
  }

  // js/model.js
  var subjectById = (id) => getState().subjects.find((s) => s.id === id) || null;
  var subjectName = (id) => subjectById(id)?.name || "Sin materia";
  var subjectColor = (id) => subjectById(id)?.color || NO_SUBJECT_COLOR;
  var upsert = (listName, data, defaults) => commit((s) => {
    const items = s[listName];
    const index = items.findIndex((i) => i.id === data.id);
    if (index >= 0) {
      items[index] = { ...items[index], ...data };
      return items[index];
    }
    const item = { ...defaults, ...data, id: uid() };
    items.push(item);
    return item;
  });
  var remove = (listName, id) => commit((s) => {
    s[listName] = s[listName].filter((i) => i.id !== id);
  });
  function applyStatus(task, previous) {
    if (task.status === "completada") task.completedAt = previous?.completedAt ?? Date.now();
    else task.completedAt = null;
  }
  function saveTask(data) {
    const now = Date.now();
    return commit((s) => {
      const index = s.tasks.findIndex((t) => t.id === data.id);
      const previous = s.tasks[index];
      if (data.id && !previous) throw new Error("Esta tarea ya no existe.");
      const task = { ...previous || { id: uid(), createdAt: now }, ...data, updatedAt: now };
      if (!previous) task.id = uid();
      applyStatus(task, previous);
      if (previous) s.tasks[index] = task;
      else s.tasks.push(task);
      return task;
    });
  }
  var toggleTask = (id) => commit((s) => {
    const task = s.tasks.find((t) => t.id === id);
    if (!task) return null;
    task.status = task.status === "completada" ? "pendiente" : "completada";
    task.completedAt = task.status === "completada" ? Date.now() : null;
    task.updatedAt = Date.now();
    return task;
  });
  var deleteTask = (id) => remove("tasks", id);
  var compareTasks = (a, b) => a.date.localeCompare(b.date) || (a.time || "99").localeCompare(b.time || "99") || ["alta", "media", "baja"].indexOf(a.priority) - ["alta", "media", "baja"].indexOf(b.priority) || a.createdAt - b.createdAt;
  var isOverdue = (task, today = isoDate()) => task.status !== "completada" && (task.deadline || task.date) < today;
  function taskCounts(tasks = getState().tasks) {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "completada").length;
    return { total, done, pending: total - done, percent: total ? Math.round(done / total * 100) : null };
  }
  var saveSubject = (data) => upsert("subjects", data, {
    objectives: [],
    syllabus: [],
    notes: [],
    resources: [],
    deliveries: [],
    debates: [],
    createdAt: Date.now()
  });
  function subjectRelations(id) {
    const s = getState();
    return {
      tasks: s.tasks.filter((t) => t.subjectId === id),
      sessions: s.sessions.filter((x) => x.subjectId === id),
      reviews: s.reviews.filter((r) => r.subjectId === id)
    };
  }
  function deleteSubject(id, mode = "keep") {
    commit((s) => {
      s.subjects = s.subjects.filter((x) => x.id !== id);
      for (const key of ["tasks", "sessions", "reviews"]) {
        if (mode === "delete") s[key] = s[key].filter((i) => i.subjectId !== id);
        else s[key].forEach((i) => {
          if (i.subjectId === id) i.subjectId = null;
        });
      }
      if (s.timer.subjectId === id) s.timer.subjectId = null;
    });
  }
  var saveSubjectItem = (subjectId, key, data) => commit((s) => {
    const subject = s.subjects.find((x) => x.id === subjectId);
    if (!subject) throw new Error("Esta materia ya no existe.");
    const index = subject[key].findIndex((i) => i.id === data.id);
    if (index >= 0) subject[key][index] = { ...subject[key][index], ...data };
    else subject[key].push({ ...data, id: uid() });
  });
  var toggleSubjectItem = (subjectId, key, itemId) => commit((s) => {
    const item = s.subjects.find((x) => x.id === subjectId)?.[key].find((i) => i.id === itemId);
    if (!item) return;
    item.done = !item.done;
    item.doneAt = item.done ? Date.now() : null;
  });
  var deleteSubjectItem = (subjectId, key, itemId) => commit((s) => {
    const subject = s.subjects.find((x) => x.id === subjectId);
    if (subject) subject[key] = subject[key].filter((i) => i.id !== itemId);
  });
  function subjectProgress(subject, tasks = getState().tasks) {
    const own = tasks.filter((t) => t.subjectId === subject.id);
    const parts = [
      ["Temario", subject.syllabus],
      ["Objetivos", subject.objectives],
      ["Entregas", subject.deliveries],
      ["Debates", subject.debates]
    ].map(([label, items]) => ({ label, done: items.filter((i) => i.done).length, total: items.length }));
    parts.push({ label: "Tareas", done: own.filter((t) => t.status === "completada").length, total: own.length });
    const done = parts.reduce((n, p) => n + p.done, 0);
    const total = parts.reduce((n, p) => n + p.total, 0);
    return { parts, done, total, percent: total ? Math.round(done / total * 100) : 0 };
  }
  var saveSession = (data) => upsert("sessions", data, {});
  var deleteSession = (id) => remove("sessions", id);
  var sumSeconds = (sessions) => sessions.reduce((n, s) => n + s.duration, 0);
  var sessionsBetween = (from, to, sessions = getState().sessions) => sessions.filter((s) => {
    const day = isoDate(s.start);
    return day >= from && day <= to;
  });
  function studyTotals(now = /* @__PURE__ */ new Date()) {
    const today = isoDate(now);
    const monday = weekStart(now);
    const month = today.slice(0, 7);
    const { sessions } = getState();
    return {
      today: sumSeconds(sessionsBetween(today, today)),
      week: sumSeconds(sessionsBetween(isoDate(monday), isoDate(addDays(monday, 6)))),
      month: sumSeconds(sessions.filter((s) => isoDate(s.start).startsWith(month))),
      total: sumSeconds(sessions)
    };
  }
  var saveReview = (data) => upsert("reviews", data, {
    createdAt: Date.now(),
    status: "pendiente",
    reviewedAt: null
  });
  var toggleReview = (id) => commit((s) => {
    const r = s.reviews.find((x) => x.id === id);
    if (!r) return null;
    r.status = r.status === "revisado" ? "pendiente" : "revisado";
    r.reviewedAt = r.status === "revisado" ? Date.now() : null;
    return r;
  });
  var deleteReview = (id) => remove("reviews", id);
  function pendingDeadlines() {
    const { subjects, tasks } = getState();
    const fromSubjects = subjects.flatMap((s) => s.deliveries.filter((d) => !d.done && d.dueDate).map((d) => ({ title: d.title, date: d.dueDate, subjectId: s.id, href: `#/subjects/${s.id}/entregas` })));
    const fromTasks = tasks.filter((t) => t.status !== "completada" && t.deadline).map((t) => ({ title: t.title, date: t.deadline, subjectId: t.subjectId, taskId: t.id }));
    return [...fromSubjects, ...fromTasks].sort((a, b) => a.date.localeCompare(b.date));
  }
  function recentActivity(limit = 8) {
    const s = getState();
    const items = [
      ...s.sessions.map((x) => ({ at: x.end, type: "session", subjectId: x.subjectId, title: x.description || "Sesi\xF3n de estudio", duration: x.duration })),
      ...s.tasks.filter((t) => t.completedAt).map((t) => ({ at: t.completedAt, type: "task_done", subjectId: t.subjectId, title: t.title })),
      ...s.tasks.filter((t) => !t.completedAt).map((t) => ({ at: t.createdAt, type: "task_new", subjectId: t.subjectId, title: t.title })),
      ...s.reviews.filter((r) => r.reviewedAt).map((r) => ({ at: r.reviewedAt, type: "review_done", subjectId: r.subjectId, title: r.title })),
      ...s.subjects.map((m) => ({ at: m.createdAt, type: "subject_new", subjectId: m.id, title: m.name })),
      ...s.subjects.flatMap((m) => m.deliveries.filter((d) => d.doneAt).map((d) => ({ at: d.doneAt, type: "delivery_done", subjectId: m.id, title: d.title })))
    ];
    return items.sort((a, b) => b.at - a.at).slice(0, limit);
  }

  // js/tasks.js
  function openTaskForm(id, defaults = {}) {
    const existing = id ? getState().tasks.find((t2) => t2.id === id) : null;
    if (id && !existing) return;
    const t = existing || {
      title: "",
      description: "",
      date: isoDate(),
      time: "",
      subjectId: "",
      priority: "media",
      status: "pendiente",
      deadline: "",
      notes: "",
      ...defaults
    };
    openModal({
      title: existing ? "Editar tarea" : "Nueva tarea",
      submitLabel: existing ? "Guardar cambios" : "Crear tarea",
      body: html`<div class="form-grid">
      ${field("T\xEDtulo", input("title", t.title, { required: true }), { wide: true })}
      ${field("Descripci\xF3n", textarea("description", t.description, { rows: 2 }), { wide: true })}
      ${field("Fecha", input("date", t.date, { type: "date", required: true }), { half: true })}
      ${field("Hora (opcional)", input("time", t.time, { type: "time" }), { half: true })}
      ${field("Materia", select("subjectId", t.subjectId || "", subjectOptions()), { wide: true })}
      ${segmented("priority", t.priority, PRIORITIES, "Prioridad")}
      ${segmented("status", t.status, TASK_STATUS, "Estado")}
      ${field("Fecha l\xEDmite (opcional)", input("deadline", t.deadline, { type: "date" }), { wide: true })}
      ${field("Notas", textarea("notes", t.notes), { wide: true })}
    </div>`,
      onSubmit: (v) => {
        if (!isValidDate(v.date)) return "Indica una fecha v\xE1lida.";
        saveTask({ ...v, id: existing?.id, subjectId: v.subjectId || null });
        attempt(() => {
        }, existing ? "Tarea actualizada" : "Tarea creada");
      },
      onDelete: existing && (() => removeTask(existing.id))
    });
  }
  async function removeTask(id) {
    const task = getState().tasks.find((t) => t.id === id);
    if (!task) return true;
    const ok = await confirmDialog({ title: "\xBFEliminar esta tarea?", message: `\xAB${task.title}\xBB se eliminar\xE1 definitivamente.` });
    return ok && !!attempt(() => deleteTask(id), "Tarea eliminada");
  }
  function taskRow(task, { showDate = true, showSubject = true, showDelete = false } = {}) {
    const done = task.status === "completada";
    const overdue = isOverdue(task);
    return html`
    <li class="task ${done ? "is-done" : ""}" data-task="${task.id}">
      <button type="button" class="check" role="checkbox" aria-checked="${done ? "true" : "false"}"
        data-action="task-toggle" data-id="${task.id}" data-focus="check-${task.id}"
        aria-label="${done ? "Marcar como pendiente" : "Marcar como completada"}: ${task.title}">${icon("check", 13)}</button>
      <button type="button" class="task-main" data-action="task-edit" data-id="${task.id}" data-focus="edit-${task.id}">
        <span class="task-title">${task.title}</span>
        <span class="meta">
          ${showSubject && html`<span class="m">${dot(subjectColor(task.subjectId))}${subjectName(task.subjectId)}</span>`}
          ${showDate && html`<span class="m">${icon("calendar", 13)}${relativeDate(task.date)}</span>`}
          ${task.time && html`<span class="m">${icon("clock", 13)}${task.time}</span>`}
          <span class="m prio prio-${task.priority}">${icon("flag", 13)}${PRIORITIES[task.priority]}</span>
          <span class="m status status-${task.status}">${TASK_STATUS[task.status]}</span>
          ${overdue && html`<span class="m overdue">Atrasada</span>`}
          ${task.deadline && !done && html`<span class="m">Límite: ${shortDate(task.deadline)}</span>`}
        </span>
      </button>
      ${showDelete && iconButton(`Eliminar ${task.title}`, "task-delete", "trash", { id: task.id })}
    </li>`;
  }
  var ui = {
    monday: weekStart(),
    selected: isoDate(),
    mode: "week",
    allDays: false,
    status: "todas",
    subject: "*",
    priority: "*",
    q: "",
    filtersOpen: false
  };
  var matches = (t) => (ui.status === "todas" || (ui.status === "abiertas" ? t.status !== "completada" : t.status === ui.status)) && (ui.subject === "*" || (t.subjectId || "") === ui.subject) && (ui.priority === "*" || t.priority === ui.priority) && (!ui.q || `${t.title} ${t.description} ${t.notes}`.toLocaleLowerCase("es").includes(ui.q.toLocaleLowerCase("es")));
  var filtersActive = () => ui.status !== "todas" || ui.subject !== "*" || ui.priority !== "*" || ui.q;
  function weekLabel() {
    const end = addDays(ui.monday, 6);
    return `${shortDate(ui.monday)} \u2013 ${shortDate(end)}`;
  }
  function filterBar() {
    if (ui.subject !== "*" && ui.subject && !subjectById(ui.subject)) ui.subject = "*";
    const subjects = { "*": "Todas las materias", ...subjectOptions() };
    return html`<button type="button" class="btn small filter-toggle" data-action="plan-filters" data-focus="plan-filters" aria-expanded="${ui.filtersOpen ? "true" : "false"}">
    ${icon("search", 16)}<span>Buscar y filtrar${filtersActive() ? " (activos)" : ""}</span></button>
  <div class="filters ${ui.filtersOpen ? "open" : ""}">
    <label class="search">${icon("search", 16)}<input type="search" value="${ui.q}" placeholder="Buscar tareas" aria-label="Buscar tareas" data-input="plan-q" data-focus="plan-q"></label>
    ${select("status", ui.status, { todas: "Todos los estados", abiertas: "Sin completar", pendiente: "Pendientes", progreso: "En progreso", completada: "Completadas" }, 'aria-label="Filtrar por estado" data-change="plan-status" data-focus="plan-status"')}
    ${select("subject", ui.subject, subjects, 'aria-label="Filtrar por materia" data-change="plan-subject" data-focus="plan-subject"')}
    ${select("priority", ui.priority, { "*": "Cualquier prioridad", alta: "Prioridad alta", media: "Prioridad media", baja: "Prioridad baja" }, 'aria-label="Filtrar por prioridad" data-change="plan-priority" data-focus="plan-priority"')}
    ${filtersActive() && button("Quitar filtros", "plan-clear", { kind: "ghost small" })}
  </div>`;
  }
  function weekView() {
    const today = isoDate();
    const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(ui.monday, i)));
    if (!days.includes(ui.selected)) ui.selected = days.includes(today) ? today : days[0];
    const tasks = getState().tasks.filter((t) => t.date >= days[0] && t.date <= days[6]);
    const shown = tasks.filter(matches).sort(compareTasks);
    const deadlines = pendingDeadlines();
    const counts = taskCounts(tasks);
    return html`
    <p class="week-summary">${counts.total ? `${counts.done} de ${counts.total} tareas completadas esta semana${filtersActive() ? `. ${shown.length} coinciden con los filtros.` : "."}` : "No hay tareas planificadas en esta semana."}</p>

    <div class="day-strip" role="group" aria-label="Elegir día">
      ${days.map((d) => {
      const n = tasks.filter((t) => t.date === d && t.status !== "completada").length;
      return html`<button type="button" data-action="plan-day" data-id="${d}" data-focus="day-${d}"
          class="${d === today ? "is-today" : ""}" aria-pressed="${!ui.allDays && d === ui.selected ? "true" : "false"}"
          aria-label="${weekdayName(d)} ${parseDate(d).getDate()}, ${n} sin completar">
          <span>${weekdayName(d).slice(0, 3)}</span><strong>${parseDate(d).getDate()}</strong><i class="${n ? "has" : ""}"></i></button>`;
    })}
    </div>
    <button type="button" class="btn ghost small all-days" data-action="plan-all-days">${ui.allDays ? "Ver solo un d\xEDa" : "Ver la semana completa"}</button>

    <div class="week ${ui.allDays ? "show-all" : ""}">
      ${days.map((d) => {
      const list2 = shown.filter((t) => t.date === d);
      const due = deadlines.filter((x) => x.date === d && !list2.some((t) => t.id === x.taskId));
      return html`<section class="day ${d === today ? "is-today" : ""} ${d === ui.selected ? "selected" : ""}" data-day="${d}" aria-label="${capitalize(weekdayName(d))} ${shortDate(d)}">
          <header>
            <h2><span>${capitalize(weekdayName(d))}</span><strong>${parseDate(d).getDate()}</strong>${d === today && html`<em class="sr-only">(hoy)</em>`}</h2>
            ${iconButton(`A\xF1adir tarea el ${shortDate(d)}`, "task-new", "plus", { id: d })}
          </header>
          ${due.map((x) => x.taskId ? html`<button type="button" class="due" data-action="task-edit" data-id="${x.taskId}">${icon("flag", 13)}<span>Vence: ${x.title}</span></button>` : html`<a class="due" href="${x.href}">${icon("flag", 13)}<span>Entrega: ${x.title}</span></a>`)}
          ${list2.length ? html`<ul class="tasks">${list2.map((t) => taskRow(t, { showDate: false }))}</ul>` : html`<p class="day-empty">${filtersActive() ? "Sin coincidencias" : "D\xEDa libre"}</p>`}
        </section>`;
    })}
    </div>`;
  }
  function allView() {
    const all = getState().tasks;
    const shown = all.filter(matches).sort(compareTasks);
    if (!all.length) {
      return emptyState2({ art: "tasks", title: "Todav\xEDa no hay tareas", text: "Crea la primera y aparecer\xE1 aqu\xED y en su d\xEDa de la semana.", action: button("Nueva tarea", "task-new", { kind: "primary", ico: "plus" }) });
    }
    if (!shown.length) return emptyState2({ title: "Ninguna tarea coincide", text: "Prueba con otros filtros.", action: button("Quitar filtros", "plan-clear") });
    const groups = [
      ["Atrasadas", shown.filter((t) => isOverdue(t))],
      ["Pendientes", shown.filter((t) => t.status !== "completada" && !isOverdue(t))],
      ["Completadas", shown.filter((t) => t.status === "completada").reverse()]
    ].filter(([, l]) => l.length);
    return groups.map(([title, l]) => html`<section class="block"><h2>${title} <span class="count">${l.length}</span></h2>
    <ul class="tasks lined">${l.map((t) => taskRow(t, { showDelete: true }))}</ul></section>`);
  }
  var plannerView = {
    title: "Weekly Planner",
    render: () => html`
    <header class="page-head">
      <div><h1>Weekly Planner</h1><p class="lede">Tu semana, de lunes a domingo.</p></div>
      <div class="head-tools">${addButton("Nueva tarea", "task-new")}</div>
    </header>
    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Vista">
        <button type="button" data-action="plan-mode" data-id="week" data-focus="mode-week" aria-pressed="${ui.mode === "week" ? "true" : "false"}">Semana</button>
        <button type="button" data-action="plan-mode" data-id="all" data-focus="mode-all" aria-pressed="${ui.mode === "all" ? "true" : "false"}">Todas las tareas</button>
      </div>
      ${ui.mode === "week" && html`<div class="week-nav">
        ${iconButton("Semana anterior", "plan-prev", "left")}
        <strong aria-live="polite">${weekLabel()}</strong>
        ${iconButton("Semana siguiente", "plan-next", "right")}
        ${button("Hoy", "plan-today", { kind: "small" })}
      </div>`}
    </div>
    ${filterBar()}
    ${ui.mode === "week" ? weekView() : allView()}`
  };
  function taskActions(rerender) {
    const set = (patch) => {
      Object.assign(ui, patch);
      rerender();
    };
    const shift = (n) => set({ monday: addDays(ui.monday, n), selected: isoDate(addDays(parseDate(ui.selected), n)) });
    return {
      "task-new": (el) => {
        const inPlanner = location.hash.startsWith("#/planner");
        const date2 = el.dataset.id || (inPlanner && ui.mode === "week" ? ui.selected : isoDate());
        openTaskForm(null, { date: date2, subjectId: el.dataset.subject || "" });
      },
      "task-edit": (el) => openTaskForm(el.dataset.id),
      "task-toggle": (el) => attempt(() => toggleTask(el.dataset.id)),
      "task-delete": (el) => removeTask(el.dataset.id),
      "plan-filters": () => set({ filtersOpen: !ui.filtersOpen }),
      "plan-prev": () => shift(-7),
      "plan-next": () => shift(7),
      "plan-today": () => set({ monday: weekStart(), selected: isoDate() }),
      "plan-day": (el) => set({ selected: el.dataset.id, allDays: false }),
      "plan-all-days": () => set({ allDays: !ui.allDays }),
      "plan-mode": (el) => set({ mode: el.dataset.id }),
      "plan-status": (el) => set({ status: el.value }),
      "plan-subject": (el) => set({ subject: el.value }),
      "plan-priority": (el) => set({ priority: el.value }),
      "plan-q": (el) => set({ q: el.value }),
      "plan-clear": () => set({ status: "todas", subject: "*", priority: "*", q: "" })
    };
  }

  // js/quotes.js
  var QUOTES = [
    "Una p\xE1gina cada d\xEDa tambi\xE9n acaba siendo un libro.",
    "Lo que hoy cuesta entender, la semana que viene tendr\xE1 nombre.",
    "Empieza por lo peque\xF1o. Suele ser suficiente para seguir.",
    "No todo es urgente. Decidir qu\xE9 lo es ya es trabajo hecho.",
    "La concentraci\xF3n se parece m\xE1s a una habitaci\xF3n ordenada que a un esfuerzo.",
    "Anota la duda. Ma\xF1ana pesar\xE1 menos y sabr\xE1s por d\xF3nde empezar.",
    "Descansar a tiempo forma parte del plan.",
    "Un rato atento vale m\xE1s que una tarde a medias.",
    "Cerrar algo, aunque sea peque\xF1o, deja sitio para pensar.",
    "El orden no es el objetivo; es lo que te permite mirar el objetivo.",
    "Releer lo que ya sabes tambi\xE9n es avanzar.",
    "Las cosas largas se hacen con tardes cortas.",
    "Hay d\xEDas de producir y d\xEDas de entender. Los dos cuentan.",
    "Pon la fecha. Lo que tiene lugar en la semana deja de rondar la cabeza.",
    "Preguntar a tiempo ahorra p\xE1ginas.",
    "La constancia rara vez hace ruido.",
    "Haz primero la versi\xF3n sencilla.",
    "Un margen en blanco no es tiempo perdido.",
    "Lo dif\xEDcil se vuelve familiar cuando se visita a menudo.",
    "Hoy basta con dejarlo un poco m\xE1s claro que ayer.",
    "Termina la frase antes de abrir otra pesta\xF1a.",
    "Planificar es hacerle un favor a quien ser\xE1s el jueves.",
    "Quien escribe lo que ha hecho descubre que no ha sido poco.",
    "Se puede ir despacio y no detenerse.",
    "Deja preparado el primer paso de ma\xF1ana.",
    "No hace falta ganas para sentarse; a veces llegan despu\xE9s.",
    "Explicarlo con tus palabras es la mejor forma de comprobarlo.",
    "Menos frentes abiertos, m\xE1s cabeza en cada uno.",
    "La curiosidad aguanta m\xE1s que la disciplina; conviene cuidarla.",
    "Revisar no es volver atr\xE1s, es afirmar el suelo.",
    "Un buen cuaderno guarda tambi\xE9n lo que a\xFAn no sabes."
  ];
  function quoteIndex(date2 = /* @__PURE__ */ new Date()) {
    const day = Math.floor(Date.UTC(date2.getFullYear(), date2.getMonth(), date2.getDate()) / 864e5);
    return (day % QUOTES.length + QUOTES.length) % QUOTES.length;
  }

  // js/overview.js
  function greeting(name, hour = (/* @__PURE__ */ new Date()).getHours()) {
    if (hour >= 6 && hour < 9) return { text: "Madrugando,", name, end: "" };
    if (hour >= 9 && hour < 14) return { text: "Buenos d\xEDas,", name, end: "" };
    if (hour >= 14 && hour < 21) return { text: "Buenas tardes,", name, end: "" };
    if (hour >= 21 && hour < 23) return { text: "Buenas noches,", name, end: "" };
    return { text: "\xBFInsomnio,", name, end: "?" };
  }
  var quoteOffset = 0;
  var tile = (tint, ico, value, label, note) => html`<li class="ft" style="--tc:${tint}"><span class="bi">${icon(ico, 21)}</span><b>${value}</b><small>${label}${note ? ` \xB7 ${note}` : ""}</small></li>`;
  function nextDelivery() {
    const today = isoDate();
    const all = pendingDeadlines();
    const next = all.find((d) => d.date >= today);
    const late = all.filter((d) => d.date < today).length;
    let body;
    if (next) {
      const days = dayDiff(next.date, today);
      const when = days === 0 ? "Vence hoy" : days === 1 ? "Vence ma\xF1ana" : `Faltan ${days} d\xEDas`;
      const inner = html`<strong>${next.title}</strong>
      <span class="meta"><span class="m">${dot(subjectColor(next.subjectId))}${subjectName(next.subjectId)}</span><span class="m">${shortDate(next.date)}</span><span class="m">${when}</span></span>`;
      body = next.taskId ? html`<button type="button" class="next" data-action="task-edit" data-id="${next.taskId}">${inner}</button>` : html`<a class="next" href="${next.href}">${inner}</a>`;
    } else {
      body = html`<p class="quiet">No hay entregas con fecha a la vista.</p>`;
    }
    return html`<section class="block"><h2>Próxima entrega</h2>${body}
    ${late > 0 && html`<p class="warn">${icon("alert", 14)}${late === 1 ? "1 entrega vencida sin completar." : `${late} entregas vencidas sin completar.`}</p>`}</section>`;
  }
  function weekProgress() {
    const monday = weekStart();
    const today = isoDate();
    const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(monday, i)));
    const weekTasks = getState().tasks.filter((t) => t.date >= days[0] && t.date <= days[6]);
    const counts = taskCounts(weekTasks);
    const seconds = days.map((d) => sumSeconds(sessionsBetween(d, d)));
    const max = Math.max(...seconds, 1);
    return html`<section class="block week-progress"><h2>Progreso semanal</h2><div class="week-card">
    <p>${counts.total ? `${counts.done} de ${counts.total} tareas de la semana completadas` : "Sin tareas planificadas esta semana"}</p>
    ${progressBar(counts.percent || 0, "Tareas de la semana completadas")}
    <ol class="mini-week" aria-label="Tiempo de estudio por día">
      ${days.map((d, i) => html`<li class="${d === today ? "is-today" : ""}" title="${capitalize(weekdayName(d))}: ${formatDuration(seconds[i])}">
        <span class="col"><span style="height:${seconds[i] ? Math.max(6, seconds[i] / max * 100) : 0}%"></span></span>
        <abbr title="${weekdayName(d)}">${["L", "M", "X", "J", "V", "S", "D"][i]}</abbr>
        <span class="sr-only">${formatDuration(seconds[i])}</span></li>`)}
    </ol></div></section>`;
  }
  var ACTIVITY = {
    session: ["timer", "Sesi\xF3n"],
    task_done: ["check", "Tarea completada"],
    task_new: ["plus", "Tarea creada"],
    review_done: ["review", "Revisado"],
    subject_new: ["subjects", "Materia creada"],
    delivery_done: ["flag", "Entrega completada"]
  };
  function activity() {
    const items = recentActivity(8);
    return html`<section class="block"><h2>Actividad reciente</h2>
    ${items.length ? html`<ul class="activity">${items.map((a) => html`<li>
      ${icon(ACTIVITY[a.type][0], 15)}
      <div><strong>${a.title}</strong>
        <span class="meta"><span class="m">${ACTIVITY[a.type][1]}${a.type === "session" ? ` de ${formatDuration(a.duration)}` : ""}</span>
        ${a.type !== "subject_new" && html`<span class="m">${subjectName(a.subjectId)}</span>`}
        <span class="m">${relativeDate(isoDate(a.at))}, ${isoTime(a.at)}</span></span></div></li>`)}</ul>` : html`<p class="quiet">Aquí aparecerán tus sesiones de estudio y las tareas que completes.</p>`}
  </section>`;
  }
  var overviewView = {
    title: "Overview",
    render: () => {
      const { settings, tasks, subjects, sessions } = getState();
      const g = greeting(settings.name);
      const totals = studyTotals();
      const counts = taskCounts();
      const upcoming = tasks.filter((t) => t.status !== "completada").sort(compareTasks).slice(0, 6);
      const fresh = !tasks.length && !subjects.length && !sessions.length;
      const percent = counts.percent ?? 0;
      return html`
      <header class="page-head hero">
        <div>
          <p class="date">${capitalize(longDate(isoDate()))}</p>
          <h1>${g.text} <span class="name">${g.name}${g.end}</span></h1>
          <div class="quote"><p>${QUOTES[(quoteIndex() + quoteOffset) % QUOTES.length]}</p>
            ${iconButton("Otra frase", "quote-next", "refresh")}</div>
        </div>
        <div class="head-tools">
          <button type="button" class="icon-btn only-m" data-action="settings" aria-label="Ajustes" title="Ajustes">${icon("settings", 21)}</button>
          ${addButton("Nueva tarea", "task-new")}
        </div>
      </header>

      ${fresh && html`<aside class="welcome">
        <div><h2>Tu espacio está en blanco.</h2><p>Crea una materia o un proyecto y después añade tareas o inicia el cronómetro. Todo lo que ves aquí se calcula con tus datos.</p></div>
        <div class="row">${button("Crear materia", "subject-new", { ico: "plus" })}<a class="btn" href="#/tools/timer">${icon("timer", 16)}<span>Abrir cronómetro</span></a></div>
      </aside>`}

      <section class="hv" aria-label="Tiempo de estudio"><div class="glow"></div>
        <small>Estudiado hoy</small>
        <div class="hb">${formatDuration(totals.today)}</div>
        <div class="hpl">
          <div><small>Esta semana</small><b>${formatDuration(totals.week)}</b></div>
          <div><small>Este mes</small><b>${formatDuration(totals.month)}</b></div>
        </div>
        <small>${counts.total ? `${counts.done} de ${counts.total} tareas completadas` : "A\xFAn no hay tareas"}</small>
        <div class="hp" role="progressbar" aria-label="Tareas completadas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div>
      </section>

      <ul class="stats tiles" aria-label="Resumen de tareas">
        ${tile("#A9BFA3", "check", counts.done, "Completadas")}
        ${tile("#B9A9D6", "clock", counts.pending, "Pendientes")}
        ${tile("#D8AFC0", "stats", counts.percent === null ? "\u2014" : `${counts.percent} %`, "Completado")}
      </ul>

      <div class="columns">
        <div>
          <section class="block"><h2>Próximas tareas</h2>
            ${upcoming.length ? html`<ul class="tasks lined">${upcoming.map((t) => taskRow(t))}</ul><a class="more" href="#/planner">Abrir el planificador</a>` : emptyState2({ art: "tasks", title: "Nada pendiente", text: tasks.length ? "Has completado todas tus tareas." : "Cuando crees tareas, las m\xE1s pr\xF3ximas aparecer\xE1n aqu\xED.", action: button("Nueva tarea", "task-new", { ico: "plus" }) })}
          </section>
        </div>
        <div>${nextDelivery()}${weekProgress()}${activity()}</div>
      </div>`;
    }
  };
  var overviewActions = (rerender) => ({
    "quote-next": () => {
      quoteOffset += 1;
      rerender();
    }
  });

  // js/backup.js
  var MAX_BACKUP_BYTES = 10 * 1024 * 1024;
  function buildBackup(now = Date.now()) {
    return { app: "folio", schemaVersion: SCHEMA_VERSION, appVersion: APP_VERSION, exportedAt: now, data: getState() };
  }
  function backupFile() {
    const now = Date.now();
    const name = `folio-backup-${isoDate(now)}-${isoTime(now).replace(":", "")}.json`;
    const text = JSON.stringify(buildBackup(now), null, 2);
    return { name, text, now };
  }
  var markBackedUp = (when) => commit((s) => {
    s.settings.lastBackupAt = when;
  });
  var isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  function parseBackup(text) {
    const fail = (...errors2) => ({ ok: false, errors: errors2 });
    if (text.length > MAX_BACKUP_BYTES) return fail("El archivo es demasiado grande para ser un backup de f\u014Dlio.");
    let file;
    try {
      file = JSON.parse(text.replace(/^﻿/, ""));
    } catch {
      return fail("El archivo no es un JSON v\xE1lido. Puede estar incompleto o ser de otro tipo.");
    }
    if (!isObject(file) || file.app !== "folio") return fail("El archivo no es un backup de f\u014Dlio.");
    if (!Number.isInteger(file.schemaVersion) || file.schemaVersion < 1) return fail("El backup no indica una versi\xF3n de datos v\xE1lida.");
    if (file.schemaVersion > SCHEMA_VERSION) return fail("El backup se cre\xF3 con una versi\xF3n m\xE1s reciente de f\u014Dlio. Actualiza la aplicaci\xF3n.");
    const data = file.data;
    if (!isObject(data)) return fail("El backup no contiene datos.");
    const errors = [];
    const required = {
      subjects: { name: "string" },
      tasks: { title: "string", date: "string" },
      sessions: { start: "number", end: "number", duration: "number" },
      reviews: { title: "string" }
    };
    const labels = { subjects: "materias", tasks: "tareas", sessions: "sesiones", reviews: "revisiones" };
    for (const [key, fields] of Object.entries(required)) {
      if (!Array.isArray(data[key])) {
        errors.push(`Falta la lista de ${labels[key]}.`);
        continue;
      }
      const bad = data[key].filter((item) => !isObject(item) || typeof item.id !== "string" || Object.entries(fields).some(([f, type]) => typeof item[f] !== type)).length;
      if (bad) errors.push(`Hay ${bad} elemento(s) incompletos o da\xF1ados en ${labels[key]}.`);
      const ids = data[key].map((i) => i?.id);
      if (new Set(ids).size !== ids.length) errors.push(`Hay identificadores repetidos en ${labels[key]}.`);
    }
    if (errors.length) return fail(...errors);
    const subjectIds = new Set(data.subjects.map((s) => s.id));
    const orphans = [...data.tasks, ...data.sessions, ...data.reviews].filter((i) => i.subjectId && !subjectIds.has(i.subjectId)).length;
    const warnings = orphans ? [`${orphans} elemento(s) apuntaban a materias inexistentes y quedar\xE1n \xABSin materia\xBB.`] : [];
    const clean = normalize(data);
    return { ok: true, data: clean, exportedAt: Number.isFinite(file.exportedAt) ? file.exportedAt : null, warnings };
  }
  function restoreBackup({ data, exportedAt }) {
    const next = structuredClone(data);
    const t = next.timer;
    if (t.status === "running") {
      const at2 = exportedAt ?? t.runningSince;
      t.accumulatedMs += Math.max(0, at2 - t.runningSince);
      t.status = "paused";
      t.pausedAt = at2;
      t.runningSince = null;
    }
    replaceAll(next);
  }
  function restoreSnapshot() {
    const snap = readSnapshot();
    if (!snap) throw new Error("No hay ning\xFAn estado anterior guardado.");
    replaceAll(normalize(snap.data));
  }

  // js/timer.js
  function elapsedMs(timer = getState().timer, now = Date.now()) {
    const running = timer.status === "running" ? Math.max(0, now - timer.runningSince) : 0;
    return timer.accumulatedMs + running;
  }
  var startTimer = () => commit(({ timer }) => {
    const now = Date.now();
    if (timer.status === "idle") Object.assign(timer, { status: "running", startedAt: now, runningSince: now, pausedAt: null, accumulatedMs: 0 });
    else if (timer.status === "paused") Object.assign(timer, { status: "running", runningSince: now, pausedAt: null });
  });
  var pauseTimer = () => commit(({ timer }) => {
    if (timer.status !== "running") return;
    const now = Date.now();
    Object.assign(timer, { accumulatedMs: elapsedMs(timer, now), status: "paused", pausedAt: now, runningSince: null });
  });
  var cleared = (timer) => ({ ...emptyTimer(), subjectId: timer.subjectId });
  var resetTimer = () => commit((s) => {
    s.timer = cleared(s.timer);
  });
  var finishTimer = () => commit((s) => {
    const { timer } = s;
    if (timer.status === "idle") return null;
    const now = Date.now();
    const end = timer.status === "paused" ? timer.pausedAt ?? now : now;
    const duration = Math.round(elapsedMs(timer, now) / 1e3);
    let session = null;
    if (duration >= 1) {
      session = { id: uid(), subjectId: timer.subjectId, description: timer.description.trim(), start: timer.startedAt, end: Math.max(end, timer.startedAt), duration };
      s.sessions.push(session);
    }
    s.timer = cleared(timer);
    return session;
  });
  var STATUS = { idle: "Detenido", running: "En marcha", paused: "En pausa" };
  function timerPanel() {
    const { timer, sessions } = getState();
    const recent = [...sessions].sort((a, b) => b.end - a.end)[0];
    return html`
    <section class="timer is-${timer.status}" aria-label="Cronómetro de estudio">
      <p class="timer-state" role="status"><span class="pulse" aria-hidden="true"></span>${STATUS[timer.status]}</p>
      <p class="clock" role="timer" data-clock>${formatClock(elapsedMs(timer))}</p>
      <div class="timer-controls">
        ${timer.status === "idle" && button("Iniciar", "timer-start", { kind: "primary big-btn", ico: "play", extra: 'data-focus="timer-main"' })}
        ${timer.status === "running" && button("Pausar", "timer-pause", { kind: "primary big-btn", ico: "pause", extra: 'data-focus="timer-main"' })}
        ${timer.status === "paused" && button("Reanudar", "timer-start", { kind: "primary big-btn", ico: "play", extra: 'data-focus="timer-main"' })}
        ${timer.status !== "idle" && button("Finalizar y guardar", "timer-finish", { kind: "big-btn", ico: "stop" })}
        ${timer.status !== "idle" && button("Reiniciar", "timer-reset", { kind: "ghost", ico: "reset" })}
      </div>
      <div class="timer-fields">
        ${field("Materia", select("subjectId", timer.subjectId || "", subjectOptions(), 'data-change="timer-subject" data-focus="timer-subject"'))}
        ${field("Descripci\xF3n de la sesi\xF3n", html`<input value="${timer.description}" maxlength="2000" placeholder="¿En qué vas a trabajar?" data-input="timer-desc" data-focus="timer-desc" autocomplete="off">`)}
      </div>
      <p class="hint">Puedes cambiar de pestaña, bloquear el dispositivo o cerrar fōlio.: el tiempo se calcula desde la hora real de inicio. La sesión se guarda al pulsar «Finalizar».</p>
      ${recent && html`<p class="hint">Última sesión: ${formatDuration(recent.duration)}, ${subjectName(recent.subjectId)}. <a href="#/tools/sessions">Ver historial</a></p>`}
    </section>`;
  }
  function paintClock() {
    const { timer } = getState();
    const value = formatClock(elapsedMs(timer));
    document.querySelectorAll("[data-clock]").forEach((el) => {
      if (el.textContent !== value) el.textContent = value;
    });
    const pill = document.querySelectorAll("[data-timer-pill]");
    pill.forEach((el) => {
      el.hidden = timer.status === "idle";
      el.classList.toggle("is-paused", timer.status === "paused");
      el.setAttribute("aria-label", `Cron\xF3metro ${STATUS[timer.status].toLowerCase()}`);
    });
    return timer.status === "running" ? value : null;
  }
  var timerActions = () => ({
    "timer-start": () => attempt(startTimer),
    "timer-pause": () => attempt(pauseTimer),
    "timer-finish": () => {
      const result = attempt(() => ({ session: finishTimer() }));
      if (!result) return;
      if (!result.session) toast("La sesi\xF3n dur\xF3 menos de un segundo y no se ha guardado.");
      else if (result.session.duration > 12 * 3600) toast("Sesi\xF3n guardada. Dura m\xE1s de 12 horas: rev\xEDsala en el historial.");
      else toast(`Sesi\xF3n guardada: ${formatDuration(result.session.duration)}`);
    },
    "timer-reset": async () => {
      if (await confirmDialog({ title: "\xBFReiniciar el cron\xF3metro?", message: "El tiempo actual se descartar\xE1 sin guardarse.", confirmLabel: "Reiniciar" })) attempt(resetTimer);
    },
    "timer-subject": (el) => attempt(() => commit((s) => {
      s.timer.subjectId = el.value || null;
    })),
    "timer-desc": (el) => attempt(() => commit((s) => {
      s.timer.description = el.value;
    }, { silent: true })),
    "timer-for": (el) => {
      if (getState().timer.status === "idle") attempt(() => commit((s) => {
        s.timer.subjectId = el.dataset.id;
      }));
      else toast("Ya hay una sesi\xF3n en curso. Final\xEDzala antes de empezar otra.", "error");
      location.hash = "#/tools/timer";
    }
  });

  // js/tools.js
  function sessionRow(s, { showDate = false, showSubject = true } = {}) {
    const nextDay = isoDate(s.start) !== isoDate(s.end);
    const label = s.description || "Sesi\xF3n de estudio";
    return html`<li data-session="${s.id}">
    ${showSubject && dot(subjectColor(s.subjectId))}
    <span class="row-main"><span class="row-title">${label}</span>
      <span class="meta">
        ${showSubject && html`<span class="m">${subjectName(s.subjectId)}</span>`}
        ${showDate && html`<span class="m">${shortDate(isoDate(s.start))}</span>`}
        <span class="m">${isoTime(s.start)} – ${isoTime(s.end)}${nextDay ? " (+1 d\xEDa)" : ""}</span>
      </span></span>
    <strong class="duration">${formatDuration(s.duration)}</strong>
    <span class="row-tools">${iconButton(`Editar ${label}`, "session-edit", "edit", { id: s.id })}${iconButton(`Eliminar ${label}`, "session-delete", "trash", { id: s.id })}</span>
  </li>`;
  }
  var at = (date2, time) => {
    const d = parseDate(date2);
    const [h, m] = time.split(":").map(Number);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  };
  function openSessionForm(id, defaults = {}) {
    const existing = id ? getState().sessions.find((s2) => s2.id === id) : null;
    if (id && !existing) return;
    const now = Date.now();
    const s = existing || { start: now - 36e5, end: now, duration: 3600, subjectId: "", description: "", ...defaults };
    const initial = {
      date: isoDate(s.start),
      startTime: isoTime(s.start),
      endTime: isoTime(s.end),
      minutes: String(Math.max(1, Math.round(s.duration / 60)))
    };
    const interval = (v) => {
      if (!isValidDate(v.date) || !isValidTime(v.startTime) || !isValidTime(v.endTime)) return null;
      const start = at(v.date, v.startTime);
      let end = at(v.date, v.endTime);
      if (end < start) end = at(isoDate(addDays(parseDate(v.date), 1)), v.endTime);
      return { start, end };
    };
    openModal({
      title: existing ? "Editar sesi\xF3n" : "A\xF1adir sesi\xF3n",
      body: html`<div class="form-grid">
      ${field("Fecha", input("date", initial.date, { type: "date", required: true }), { wide: true })}
      ${field("Hora de inicio", input("startTime", initial.startTime, { type: "time", required: true }), { half: true })}
      ${field("Hora de finalizaci\xF3n", input("endTime", initial.endTime, { type: "time", required: true }), { half: true })}
      ${field("Duraci\xF3n en minutos", input("minutes", initial.minutes, { type: "number", required: true, extra: 'min="1" max="1440" step="1" inputmode="numeric"' }), { wide: true, hint: "Sin contar las pausas. Si la hora final es anterior a la inicial, se entiende que acaba al d\xEDa siguiente." })}
      ${field("Materia", select("subjectId", s.subjectId || "", subjectOptions()), { wide: true })}
      ${field("Descripci\xF3n", textarea("description", s.description, { rows: 2 }), { wide: true })}
    </div>`,
      onMount: (dialog) => {
        const form = dialog.querySelector("form");
        ["date", "startTime", "endTime"].forEach((name) => form.elements[name].addEventListener("change", () => {
          const span = interval(Object.fromEntries(new FormData(form)));
          if (span) form.elements.minutes.value = String(Math.max(1, Math.round((span.end - span.start) / 6e4)));
        }));
      },
      onSubmit: (v) => {
        const span = interval(v);
        if (!span) return "Revisa la fecha y las horas.";
        const timesChanged = !existing || v.date !== initial.date || v.startTime !== initial.startTime || v.endTime !== initial.endTime;
        const { start, end } = timesChanged ? span : existing;
        const minutesChanged = !existing || v.minutes !== initial.minutes || timesChanged;
        const duration = minutesChanged ? Math.round(Number(v.minutes)) * 60 : existing.duration;
        if (!(duration > 0)) return "La duraci\xF3n debe ser de al menos un minuto.";
        if (minutesChanged && duration > Math.ceil((end - start) / 6e4) * 60) return "La duraci\xF3n no puede superar el tiempo entre el inicio y el final.";
        if (end > Date.now() + 6e4) return "La sesi\xF3n no puede terminar en el futuro.";
        saveSession({ id: existing?.id, subjectId: v.subjectId || null, description: v.description, start, end, duration });
        toast(existing ? "Sesi\xF3n actualizada" : "Sesi\xF3n a\xF1adida");
      },
      onDelete: existing && (() => removeSession(existing.id))
    });
  }
  async function removeSession(id) {
    const ok = await confirmDialog({ title: "\xBFEliminar esta sesi\xF3n?", message: "Su tiempo dejar\xE1 de contar en las estad\xEDsticas y en la materia." });
    return ok && !!attempt(() => deleteSession(id), "Sesi\xF3n eliminada");
  }
  var sessionFilter = "*";
  var sessionLimit = 60;
  function sessionsPanel() {
    const { sessions } = getState();
    if (sessionFilter !== "*" && sessionFilter && !subjectById(sessionFilter)) sessionFilter = "*";
    const filtered = sessions.filter((s) => sessionFilter === "*" || (s.subjectId || "") === sessionFilter).sort((a, b) => b.start - a.start);
    const groups = /* @__PURE__ */ new Map();
    filtered.slice(0, sessionLimit).forEach((s) => {
      const day = isoDate(s.start);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(s);
    });
    return html`
    <div class="toolbar">
      ${sessions.length > 0 && select("f", sessionFilter, { "*": "Todas las materias", ...subjectOptions() }, 'aria-label="Filtrar por materia" data-change="session-filter" data-focus="session-filter"')}
      <span class="total">${sessions.length ? `${filtered.length} ${filtered.length === 1 ? "sesi\xF3n" : "sesiones"}, ${formatDuration(sumSeconds(filtered))} en total` : ""}</span>
      ${button("A\xF1adir sesi\xF3n", "session-new", { ico: "plus" })}
    </div>
    ${!sessions.length ? emptyState2({ art: "time", title: "Sin tiempo registrado", text: "Las sesiones del cron\xF3metro aparecer\xE1n aqu\xED. Tambi\xE9n puedes a\xF1adirlas a mano.", action: html`<a class="btn primary" href="#/tools/timer">${icon("timer", 16)}<span>Abrir cronómetro</span></a>` }) : !filtered.length ? html`<p class="quiet">No hay sesiones de esta materia.</p>` : [...groups].map(([day, list2]) => html`<section class="block">
          <header class="section-head"><h2>${capitalize(longDate(day))}</h2><span class="hint">${formatDuration(sumSeconds(filtered.filter((s) => isoDate(s.start) === day)))}</span></header>
          <ul class="rows">${list2.map((s) => sessionRow(s))}</ul></section>`)}
    ${filtered.length > sessionLimit && button("Mostrar m\xE1s", "session-more")}`;
  }
  function reviewRow(r, { showSubject = true } = {}) {
    const done = r.status === "revisado";
    return html`<li class="${done ? "is-done" : ""}" data-review="${r.id}">
    <button type="button" class="check" role="checkbox" aria-checked="${done ? "true" : "false"}" data-action="review-toggle" data-id="${r.id}" data-focus="review-${r.id}" aria-label="Revisado: ${r.title}">${icon("check", 13)}</button>
    <span class="row-main"><span class="row-title">${r.title}</span>
      <span class="meta">
        ${showSubject && html`<span class="m">${dot(subjectColor(r.subjectId))}${subjectName(r.subjectId)}</span>`}
        ${r.dueDate && html`<span class="m">${icon("calendar", 13)}Repasar: ${shortDate(r.dueDate)}</span>`}
        <span class="m">Creada: ${shortDate(isoDate(r.createdAt))}</span>
        ${done ? html`<span class="m">Revisado: ${shortDate(isoDate(r.reviewedAt))}</span>` : html`<span class="m">Pendiente</span>`}
        ${!done && r.dueDate && r.dueDate <= isoDate() && html`<span class="m overdue">${r.dueDate === isoDate() ? "Toca hoy" : "Atrasada"}</span>`}
      </span>
      ${r.description && html`<span class="pre">${r.description}</span>`}</span>
    <span class="row-tools">${iconButton(`Editar ${r.title}`, "review-edit", "edit", { id: r.id })}${iconButton(`Eliminar ${r.title}`, "review-delete", "trash", { id: r.id })}</span>
  </li>`;
  }
  function openReviewForm(id, defaults = {}) {
    const existing = id ? getState().reviews.find((r2) => r2.id === id) : null;
    if (id && !existing) return;
    const r = existing || { title: "", description: "", subjectId: "", dueDate: isoDate(addDays(/* @__PURE__ */ new Date(), 3)), status: "pendiente", ...defaults };
    openModal({
      title: existing ? "Editar revisi\xF3n" : "Nueva revisi\xF3n",
      body: html`<div class="form-grid">
      ${field("T\xEDtulo", input("title", r.title, { required: true }), { wide: true })}
      ${field("Descripci\xF3n", textarea("description", r.description), { wide: true })}
      ${field("Materia", select("subjectId", r.subjectId || "", subjectOptions()), { wide: true })}
      ${field("Fecha prevista de revisi\xF3n", input("dueDate", r.dueDate, { type: "date" }), { half: true })}
      ${field("Estado", select("status", r.status, { pendiente: "Pendiente", revisado: "Revisado" }), { half: true })}
    </div>
    ${existing && html`<p class="hint">Creada el ${fullDate(isoDate(existing.createdAt))}.</p>`}`,
      onSubmit: (v) => {
        saveReview({ ...v, id: existing?.id, subjectId: v.subjectId || null, reviewedAt: v.status === "revisado" ? existing?.reviewedAt ?? Date.now() : null });
        toast(existing ? "Revisi\xF3n actualizada" : "Revisi\xF3n guardada");
      }
    });
  }
  var reviewTab = "pendiente";
  function reviewsPanel() {
    const { reviews } = getState();
    const pending = reviews.filter((r) => r.status === "pendiente").sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    const done = reviews.filter((r) => r.status === "revisado").sort((a, b) => b.reviewedAt - a.reviewedAt);
    const list2 = reviewTab === "pendiente" ? pending : done;
    return html`
    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Estado">
        <button type="button" data-action="review-tab" data-id="pendiente" data-focus="rt-p" aria-pressed="${reviewTab === "pendiente" ? "true" : "false"}">Pendientes (${pending.length})</button>
        <button type="button" data-action="review-tab" data-id="revisado" data-focus="rt-r" aria-pressed="${reviewTab === "revisado" ? "true" : "false"}">Historial (${done.length})</button>
      </div>
      ${button("Nueva revisi\xF3n", "review-new", { ico: "plus" })}
    </div>
    ${list2.length ? html`<ul class="rows">${list2.map((r) => reviewRow(r))}</ul>` : emptyState2({ art: "reviews", title: reviewTab === "pendiente" ? "Nada pendiente de repasar" : "El historial est\xE1 vac\xEDo", text: reviewTab === "pendiente" ? "Guarda conceptos, cap\xEDtulos o ejercicios a los que quieras volver." : "Lo que marques como revisado quedar\xE1 aqu\xED.", action: reviewTab === "pendiente" && button("Nueva revisi\xF3n", "review-new", { kind: "primary", ico: "plus" }) })}`;
  }
  var summary = (d) => `${d.subjects.length} materias, ${d.tasks.length} tareas, ${d.sessions.length} sesiones y ${d.reviews.length} revisiones`;
  var importErrors = [];
  function download() {
    attempt(() => {
      const { name, text, now } = backupFile();
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3e4);
      markBackedUp(now);
    }, "Copia de seguridad generada");
  }
  var shareableFile = () => {
    const { name, text, now } = backupFile();
    const file = new File([text], name, { type: "text/plain" });
    return navigator.canShare?.({ files: [file] }) ? { file, now } : null;
  };
  function backupPanel() {
    const state2 = getState();
    const snap = readSnapshot();
    const last = state2.settings.lastBackupAt;
    return html`
    <div class="columns even">
      <section class="block"><h2>Exportar</h2><div class="card">
        <p>Guarda un archivo JSON con todo: ${summary(state2)}, además de apuntes, recursos y ajustes.</p>
        <p class="hint">${last ? `\xDAltima copia: ${fullDate(isoDate(last))}, ${isoTime(last)}.` : "Todav\xEDa no has creado ninguna copia."}</p>
        <div class="row">${button("Descargar backup", "backup-export", { kind: "primary", ico: "download" })}
        ${shareableFile() && button("Compartir", "backup-share", { ico: "share" })}</div>
      </div></section>
      <section class="block"><h2>Importar</h2><div class="card">
        <p>Restaura un backup. Se comprueba el archivo y se te pide confirmación antes de reemplazar nada.</p>
        <label class="btn file-btn">${icon("upload", 16)}<span>Elegir archivo</span>
          <input type="file" accept=".json,.txt,application/json,text/plain" data-change="backup-file" class="sr-only"></label>
        <p class="loading" data-loading hidden>Leyendo archivo…</p>
        ${importErrors.length > 0 && html`<div class="form-error" role="alert"><strong>No se ha importado nada.</strong><ul>${importErrors.map((e) => html`<li>${e}</li>`)}</ul></div>`}
        ${snap && html`<div class="snapshot"><p class="hint">Antes de la última restauración (${fullDate(isoDate(snap.savedAt))}, ${isoTime(snap.savedAt)}) tenías ${summary(snap.data)}.</p>
          ${button("Recuperar ese estado", "backup-undo", { kind: "small", ico: "undo" })}</div>`}
      </div></section>
    </div>
    <p class="notice">${icon("info", 16)}<span>Tus datos se guardan solo en este navegador y en este dispositivo. No se sincronizan con otros: para llevarlos de un equipo a otro, exporta aquí e importa allí. Borrar los datos de navegación también los borra.</span></p>`;
  }
  async function importFile(el, rerender) {
    const file = el.files?.[0];
    el.value = "";
    if (!file) return;
    importErrors = [];
    const loading = document.querySelector("[data-loading]");
    if (loading) loading.hidden = false;
    let result;
    try {
      if (file.size > MAX_BACKUP_BYTES) result = { ok: false, errors: ["El archivo es demasiado grande para ser un backup de f\u014Dlio."] };
      else result = parseBackup(await file.text());
    } catch {
      result = { ok: false, errors: ["No se ha podido leer el archivo."] };
    }
    if (!result.ok) {
      importErrors = result.errors;
      rerender();
      return;
    }
    rerender();
    openModal({
      title: "\xBFReemplazar tus datos?",
      submitLabel: "Reemplazar datos",
      danger: true,
      guard: false,
      body: html`
      <dl class="facts">
        <div><dt>El archivo contiene</dt><dd>${summary(result.data)}${result.exportedAt && ` (copia del ${fullDate(isoDate(result.exportedAt))})`}</dd></div>
        <div><dt>Ahora tienes</dt><dd>${summary(getState())}</dd></div>
      </dl>
      ${result.warnings.map((w) => html`<p class="warn">${icon("alert", 14)}${w}</p>`)}
      <p>Los datos actuales se sustituirán. fōlio. guardará una instantánea para que puedas recuperarlos desde esta pantalla.</p>`,
      extraActions: button("Descargar los actuales", "noop", { kind: "ghost", ico: "download", extra: "data-download-current" }),
      onMount: (dialog) => dialog.querySelector("[data-download-current]").addEventListener("click", download),
      onSubmit: () => {
        restoreBackup(result);
        toast("Datos restaurados");
      }
    });
  }
  var TOOLS = {
    timer: { label: "Cron\xF3metro", icon: "timer", render: timerPanel },
    sessions: { label: "Tiempo de estudio", icon: "history", render: sessionsPanel },
    reviews: { label: "Revisiones", icon: "review", render: reviewsPanel },
    backup: { label: "Backup", icon: "backup", render: backupPanel }
  };
  var toolsView = {
    title: "Tools",
    render: ([tool]) => {
      const current = TOOLS[tool] ? tool : "timer";
      return html`
      <header class="page-head"><div><h1>Tools</h1><p class="lede">Cronómetro, historial, repasos y copias de seguridad.</p></div></header>
      <div class="tool-nav" role="navigation" aria-label="Herramientas">
        ${Object.entries(TOOLS).map(([k, t]) => html`<a href="#/tools/${k}" data-focus="tool-${k}" ${k === current ? 'aria-current="page"' : ""}>${icon(t.icon, 18)}<span>${t.label}</span></a>`)}
      </div>
      ${TOOLS[current].render()}`;
    }
  };
  var toolActions = (rerender) => ({
    "session-new": (el) => openSessionForm(null, { subjectId: el.dataset.subject || "" }),
    "session-edit": (el) => openSessionForm(el.dataset.id),
    "session-delete": (el) => removeSession(el.dataset.id),
    "session-filter": (el) => {
      sessionFilter = el.value;
      sessionLimit = 60;
      rerender();
    },
    "session-more": () => {
      sessionLimit += 60;
      rerender();
    },
    "review-new": (el) => openReviewForm(null, { subjectId: el.dataset.subject || "" }),
    "review-edit": (el) => openReviewForm(el.dataset.id),
    "review-toggle": (el) => {
      const r = attempt(() => toggleReview(el.dataset.id));
      if (r?.status) toast(r.status === "revisado" ? "Marcado como revisado" : "Vuelve a pendientes");
    },
    "review-delete": async (el) => {
      const r = getState().reviews.find((x) => x.id === el.dataset.id);
      if (r && await confirmDialog({ title: "\xBFEliminar esta revisi\xF3n?", message: `\xAB${r.title}\xBB se eliminar\xE1 definitivamente.` })) attempt(() => deleteReview(r.id), "Revisi\xF3n eliminada");
    },
    "review-tab": (el) => {
      reviewTab = el.dataset.id;
      rerender();
    },
    "backup-export": download,
    "backup-share": async () => {
      const share = shareableFile();
      if (!share) return;
      try {
        await navigator.share({ files: [share.file], title: "Backup de f\u014Dlio." });
        attempt(() => markBackedUp(share.now));
      } catch (error) {
        if (error.name !== "AbortError") toast("No se ha podido compartir. Usa \xABDescargar backup\xBB.", "error");
      }
    },
    "backup-file": (el) => importFile(el, rerender),
    "backup-undo": async () => {
      if (await confirmDialog({ title: "\xBFRecuperar el estado anterior?", message: "Los datos actuales se sustituir\xE1n por la instant\xE1nea (y pasar\xE1n a ser la nueva instant\xE1nea).", confirmLabel: "Recuperar" })) {
        attempt(restoreSnapshot, "Estado anterior recuperado");
      }
    }
  });

  // js/subjects.js
  var TABS = {
    resumen: "Resumen",
    temario: "Temario",
    objetivos: "Objetivos",
    apuntes: "Apuntes",
    recursos: "Recursos",
    entregas: "Entregas",
    debates: "Debates",
    tareas: "Tareas",
    sesiones: "Sesiones",
    revisiones: "Revisiones"
  };
  function openSubjectForm(id) {
    const existing = id ? subjectById(id) : null;
    const used = getState().subjects.length;
    const s = existing || { name: "", teacher: "", description: "", color: SUBJECT_COLORS[used % SUBJECT_COLORS.length].value, startDate: "", endDate: "", status: "activa" };
    const palette = SUBJECT_COLORS.some((c) => c.value === s.color) ? SUBJECT_COLORS : [...SUBJECT_COLORS, { value: s.color, name: "Actual" }];
    openModal({
      title: existing ? "Editar materia" : "Nueva materia",
      submitLabel: existing ? "Guardar cambios" : "Crear materia",
      body: html`<div class="form-grid">
      ${field("Nombre", input("name", s.name, { required: true, max: 200 }), { wide: true })}
      ${field("Profesor o responsable", input("teacher", s.teacher, { max: 200 }), { wide: true })}
      ${field("Descripci\xF3n", textarea("description", s.description), { wide: true })}
      <fieldset class="field wide swatches"><legend class="field-label">Color</legend><div>
        ${palette.map((c) => html`<label title="${c.name}"><input type="radio" name="color" value="${c.value}" ${c.value === s.color ? "checked" : ""}><span style="background:${c.value}"></span><span class="sr-only">${c.name}</span></label>`)}
      </div></fieldset>
      ${field("Fecha de inicio", input("startDate", s.startDate, { type: "date" }), { half: true })}
      ${field("Fecha de finalizaci\xF3n", input("endDate", s.endDate, { type: "date" }), { half: true })}
      ${field("Estado", select("status", s.status, SUBJECT_STATUS), { wide: true })}
    </div>`,
      onSubmit: (v) => {
        if (v.startDate && v.endDate && v.endDate < v.startDate) return "La fecha de finalizaci\xF3n es anterior a la de inicio.";
        const saved = saveSubject({ ...v, id: existing?.id });
        attempt(() => {
        }, existing ? "Materia actualizada" : "Materia creada");
        if (!existing) location.hash = `#/subjects/${saved.id}`;
      }
    });
  }
  function openDeleteSubject(id) {
    const s = subjectById(id);
    if (!s) return;
    const r = subjectRelations(id);
    const related = r.tasks.length + r.sessions.length + r.reviews.length;
    openModal({
      title: "Eliminar materia",
      submitLabel: "Eliminar materia",
      danger: true,
      guard: false,
      body: html`
      <p>Vas a eliminar <strong>${s.name}</strong> junto con su temario, objetivos, apuntes, recursos, entregas y debates.</p>
      ${related > 0 && html`<fieldset class="choices">
        <legend>Tiene ${r.tasks.length} tarea(s), ${r.sessions.length} sesión(es) y ${r.reviews.length} revisión(es). ¿Qué hacemos con ellas?</legend>
        <label><input type="radio" name="mode" value="keep" checked><span><strong>Conservarlas sin materia</strong>El historial y el tiempo total se mantienen.</span></label>
        <label><input type="radio" name="mode" value="delete"><span><strong>Eliminarlas también</strong>Las estadísticas dejarán de contarlas.</span></label>
      </fieldset>`}
      <p class="hint">Esta acción no se puede deshacer.</p>`,
      onSubmit: (v) => {
        location.hash = "#/subjects";
        deleteSubject(id, v.mode === "delete" ? "delete" : "keep");
        attempt(() => {
        }, "Materia eliminada");
      }
    });
  }
  var ITEM_FORMS = {
    syllabus: { name: "tema", fields: (i) => field("Tema", input("text", i.text, { required: true, max: 500 }), { wide: true }) },
    objectives: { name: "objetivo", fields: (i) => field("Objetivo", input("text", i.text, { required: true, max: 500 }), { wide: true }) },
    notes: {
      name: "apunte",
      fields: (i) => html`${field("T\xEDtulo", input("title", i.title, { required: true }), { wide: true })}
      ${field("Contenido", textarea("body", i.body, { rows: 12 }), { wide: true })}`
    },
    resources: {
      name: "recurso",
      fields: (i) => html`${field("T\xEDtulo", input("title", i.title, { required: true }), { wide: true })}
      ${field("Enlace", input("url", i.url, { max: 2e3, placeholder: "https://", extra: 'inputmode="url" autocapitalize="off" autocomplete="off"' }), { wide: true })}
      ${field("Nota", textarea("note", i.note, { rows: 2 }), { wide: true })}`
    },
    deliveries: {
      name: "entrega",
      female: true,
      fields: (i) => html`${field("T\xEDtulo", input("title", i.title, { required: true }), { wide: true })}
      ${field("Fecha de entrega", input("dueDate", i.dueDate, { type: "date" }), { wide: true })}
      ${field("Notas", textarea("notes", i.notes), { wide: true })}`
    },
    debates: {
      name: "debate",
      fields: (i) => html`${field("Tema del debate", input("title", i.title, { required: true }), { wide: true })}
      ${field("Fecha l\xEDmite", input("dueDate", i.dueDate, { type: "date" }), { wide: true })}
      ${field("Ideas y aportaciones", textarea("notes", i.notes, { rows: 6 }), { wide: true })}`
    }
  };
  function openItemForm(subjectId, key, itemId) {
    const subject = subjectById(subjectId);
    const existing = subject?.[key].find((i) => i.id === itemId);
    const cfg = ITEM_FORMS[key];
    const item = existing || { text: "", title: "", body: "", url: "", note: "", dueDate: "", notes: "" };
    openModal({
      title: existing ? `Editar ${cfg.name}` : `${cfg.female ? "Nueva" : "Nuevo"} ${cfg.name}`,
      body: html`<div class="form-grid">${cfg.fields(item)}</div>`,
      onSubmit: (v) => {
        if (key === "resources" && v.url) {
          if (!/^[a-z][a-z0-9+.-]*:/i.test(v.url)) v.url = `https://${v.url}`;
          if (!safeUrl(v.url)) return "El enlace debe empezar por https://, http:// o mailto:.";
        }
        const base = existing ? { id: existing.id } : { done: false, doneAt: null, createdAt: Date.now() };
        saveSubjectItem(subjectId, key, { ...base, ...v, ...key === "notes" ? { updatedAt: Date.now() } : {} });
        attempt(() => {
        }, "Guardado");
      }
    });
  }
  var folderSvg = (color, hasContent) => {
    const body = "M10 12a8 8 0 0 1 8-8h24a8 8 0 0 1 6 3l5 6h49a8 8 0 0 1 8 8v63a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z";
    return html`<svg viewBox="0 0 120 96" aria-hidden="true" focusable="false">
    <path d="${body}" fill="${color}"/><path d="${body}" fill="#000" opacity=".24"/>
    ${hasContent && html`<g class="pp"><rect x="20" y="16" width="80" height="50" rx="4" fill="#fff"/><rect x="27" y="26" width="42" height="4" rx="2" fill="#000" opacity=".12"/><rect x="27" y="35" width="30" height="4" rx="2" fill="#000" opacity=".12"/></g>`}
    <path d="M10 30a8 8 0 0 1 8-8h84a8 8 0 0 1 8 8v54a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z" fill="${color}"/>
    <path d="M10 30a8 8 0 0 1 8-8h84a8 8 0 0 1 8 8v3H10z" fill="#fff" opacity=".32"/></svg>`;
  };
  function listView() {
    const { subjects, tasks, sessions } = getState();
    const order = ["activa", "pausada", "finalizada"];
    const sorted = [...subjects].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.name.localeCompare(b.name, "es"));
    return html`
    <header class="page-head">
      <div><h1>Subjects</h1><p class="lede">Asignaturas, materias y proyectos.</p></div>
      <div class="head-tools">${addButton("Nueva materia", "subject-new")}</div>
    </header>
    ${sorted.length ? html`<ul class="folders">${sorted.map((s) => {
      const p = subjectProgress(s);
      const time = sumSeconds(sessions.filter((x) => x.subjectId === s.id));
      const hasContent = p.total > 0 || time > 0 || tasks.some((t) => t.subjectId === s.id);
      return html`<li><a href="#/subjects/${s.id}">
        ${folderSvg(s.color, hasContent)}
        <span class="fn">${s.name}</span>
        <small>${s.status === "activa" ? "" : `${SUBJECT_STATUS[s.status]} \xB7 `}${formatDuration(time)} · ${p.percent} %</small>
      </a></li>`;
    })}</ul>` : emptyState2({ art: "subjects", title: "Todav\xEDa no hay materias", text: "Una materia puede ser una asignatura del m\xE1ster, un proyecto personal o cualquier \xE1rea a la que quieras dedicar tiempo.", action: button("Crear materia", "subject-new", { kind: "primary", ico: "plus" }) })}`;
  }
  var sectionHead = (title, addLabel, key) => html`<header class="section-head"><h2>${title}</h2>
  ${addLabel && button(addLabel, "item-new", { ico: "plus", kind: "small", id: key })}</header>`;
  var itemTools = (key, item, label) => html`<span class="row-tools">
  ${iconButton(`Editar ${label}`, "item-edit", "edit", { id: `${key}:${item.id}` })}
  ${iconButton(`Eliminar ${label}`, "item-delete", "trash", { id: `${key}:${item.id}` })}</span>`;
  var itemCheck = (key, item, label) => html`<button type="button" class="check" role="checkbox" aria-checked="${item.done ? "true" : "false"}"
  data-action="item-toggle" data-id="${key}:${item.id}" data-focus="item-${item.id}" aria-label="Completado: ${label}">${icon("check", 13)}</button>`;
  function checklist(s, key, title, singular, emptyText) {
    const items = s[key];
    return html`${sectionHead(title, null, key)}
    <form class="quick-add" data-submit="item-quick" data-key="${key}">
      <input name="text" maxlength="500" placeholder="Añadir ${singular}" aria-label="Añadir ${singular}" data-focus="quick-${key}" autocomplete="off">
      <button type="submit" class="btn">${icon("plus", 16)}<span>Añadir</span></button>
    </form>
    ${items.length ? html`<p class="hint">${items.filter((i) => i.done).length} de ${items.length} completados</p>
      <ul class="rows">${items.map((i) => html`<li class="${i.done ? "is-done" : ""}">${itemCheck(key, i, i.text)}<span class="row-main"><span class="row-title">${i.text}</span></span>${itemTools(key, i, i.text)}</li>`)}</ul>` : html`<p class="quiet">${emptyText}</p>`}`;
  }
  function datedList(s, key, title, addLabel, emptyText) {
    const items = [...s[key]].sort((a, b) => Number(a.done) - Number(b.done) || (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    return html`${sectionHead(title, addLabel, key)}
    ${items.length ? html`<ul class="rows">${items.map((i) => html`<li class="${i.done ? "is-done" : ""}">
      ${itemCheck(key, i, i.title)}
      <span class="row-main"><span class="row-title">${i.title}</span>
        <span class="meta">${i.dueDate && html`<span class="m">${icon("calendar", 13)}${shortDate(i.dueDate)}</span>`}
        <span class="m">${i.done ? "Completado" : "Pendiente"}</span>
        ${!i.done && i.dueDate && i.dueDate < isoDate() && html`<span class="m overdue">Vencido</span>`}</span>
        ${i.notes && html`<span class="pre">${i.notes}</span>`}</span>
      ${itemTools(key, i, i.title)}</li>`)}</ul>` : html`<p class="quiet">${emptyText}</p>`}`;
  }
  var TAB_BODY = {
    resumen: (s) => {
      const p = subjectProgress(s);
      const r = subjectRelations(s.id);
      const pending = r.reviews.filter((x) => x.status === "pendiente").length;
      return html`<div class="columns">
      <div>
        <section class="block"><h2>Sobre esta materia</h2>
          ${s.description ? html`<p class="pre">${s.description}</p>` : html`<p class="quiet">Sin descripción. Puedes añadirla desde «Editar».</p>`}
          <dl class="facts">
            <div><dt>Responsable</dt><dd>${s.teacher || "\u2014"}</dd></div>
            <div><dt>Inicio</dt><dd>${s.startDate ? fullDate(s.startDate) : "\u2014"}</dd></div>
            <div><dt>Finalización</dt><dd>${s.endDate ? fullDate(s.endDate) : "\u2014"}</dd></div>
            <div><dt>Estado</dt><dd>${SUBJECT_STATUS[s.status]}</dd></div>
          </dl>
        </section>
      </div>
      <div>
        <section class="block"><h2>Progreso</h2><div class="card">
          <p class="big">${p.percent} %</p>
          ${progressBar(p.percent, "Progreso de la materia", s.color)}
          <p class="hint" style="margin-top:8px">${p.total ? `${p.done} de ${p.total} elementos completados.` : "A\xF1ade temas, objetivos, entregas o tareas para medir el avance."}</p>
          ${p.total > 0 && html`<dl class="facts compact">${p.parts.filter((x) => x.total).map((x) => html`<div><dt>${x.label}</dt><dd>${x.done} / ${x.total}</dd></div>`)}</dl>`}
        </div></section>
        <section class="block"><h2>Tiempo dedicado</h2><div class="card">
          <p class="big" data-testid="subject-time">${formatDuration(sumSeconds(r.sessions))}</p>
          <p class="hint" style="margin-bottom:12px">${r.sessions.length} ${r.sessions.length === 1 ? "sesi\xF3n" : "sesiones"}. ${pending} ${pending === 1 ? "revisi\xF3n pendiente" : "revisiones pendientes"}.</p>
          ${button("Estudiar esta materia", "timer-for", { ico: "play", id: s.id, kind: "primary" })}
        </div></section>
      </div></div>`;
    },
    temario: (s) => checklist(s, "syllabus", "Temario", "un tema", "Escribe los temas o bloques que tienes que cubrir."),
    objetivos: (s) => checklist(s, "objectives", "Objetivos", "un objetivo", "Define qu\xE9 quieres conseguir con esta materia."),
    apuntes: (s) => html`${sectionHead("Apuntes", "Nuevo apunte", "notes")}
    ${s.notes.length ? html`<ul class="rows">${[...s.notes].sort((a, b) => b.updatedAt - a.updatedAt).map((n) => html`<li>
      <details class="row-main"><summary><span class="row-title">${n.title}</span><span class="meta"><span class="m">Actualizado: ${relativeDate(isoDate(n.updatedAt))}, ${isoTime(n.updatedAt)}</span></span></summary>
      <div class="pre note-body">${n.body || "Sin contenido."}</div></details>${itemTools("notes", n, n.title)}</li>`)}</ul>` : html`<p class="quiet">Guarda aquí ideas, resúmenes y esquemas en texto.</p>`}`,
    recursos: (s) => html`${sectionHead("Recursos y enlaces", "Nuevo recurso", "resources")}
    ${s.resources.length ? html`<ul class="rows">${s.resources.map((r) => html`<li>
      <span class="row-main">
        ${safeUrl(r.url) ? html`<a class="row-title" href="${safeUrl(r.url)}" target="_blank" rel="noopener noreferrer">${r.title} ${icon("link", 13)}</a>` : html`<span class="row-title">${r.title}</span>`}
        ${r.url && html`<span class="url">${r.url}</span>`}
        ${r.note && html`<span class="pre">${r.note}</span>`}</span>
      ${itemTools("resources", r, r.title)}</li>`)}</ul>` : html`<p class="quiet">Enlaces al campus, artículos, vídeos o carpetas compartidas.</p>`}`,
    entregas: (s) => datedList(s, "deliveries", "Entregas", "Nueva entrega", "Las entregas con fecha aparecen en el panel y en el planificador."),
    debates: (s) => datedList(s, "debates", "Debates", "Nuevo debate", "Registra debates o foros en los que participar y tus ideas para cada uno."),
    tareas: (s) => {
      const list2 = subjectRelations(s.id).tasks.sort(compareTasks);
      return html`<header class="section-head"><h2>Tareas</h2>${button("Nueva tarea", "task-new", { ico: "plus", kind: "small", extra: `data-subject="${s.id}"` })}</header>
      ${list2.length ? html`<ul class="tasks lined">${list2.map((t) => taskRow(t, { showSubject: false, showDelete: true }))}</ul>` : html`<p class="quiet">No hay tareas asociadas a esta materia.</p>`}`;
    },
    sesiones: (s) => {
      const list2 = subjectRelations(s.id).sessions.sort((a, b) => b.start - a.start);
      return html`<header class="section-head"><h2>Sesiones de estudio</h2>${button("A\xF1adir sesi\xF3n", "session-new", { ico: "plus", kind: "small", extra: `data-subject="${s.id}"` })}</header>
      ${list2.length ? html`<p class="hint">Total: ${formatDuration(sumSeconds(list2))}</p><ul class="rows">${list2.map((x) => sessionRow(x, { showDate: true, showSubject: false }))}</ul>` : html`<p class="quiet">Todavía no has registrado tiempo en esta materia.</p>`}`;
    },
    revisiones: (s) => {
      const list2 = subjectRelations(s.id).reviews.sort((a, b) => a.status.localeCompare(b.status) || (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
      return html`<header class="section-head"><h2>Revisiones</h2>${button("Nueva revisi\xF3n", "review-new", { ico: "plus", kind: "small", extra: `data-subject="${s.id}"` })}</header>
      ${list2.length ? html`<ul class="rows">${list2.map((x) => reviewRow(x, { showSubject: false }))}</ul>` : html`<p class="quiet">Nada que repasar en esta materia.</p>`}`;
    }
  };
  function detailView(id, tab) {
    const s = subjectById(id);
    if (!s) {
      return emptyState2({ art: "subjects", title: "Esta materia no existe", text: "Puede que se haya eliminado.", action: html`<a class="btn" href="#/subjects">Ver materias</a>` });
    }
    const current = TABS[tab] ? tab : "resumen";
    return html`
    <a class="back" href="#/subjects">${icon("back", 15)}Materias</a>
    <header class="page-head subject-head">
      <div><h1>${dot(s.color)}<span>${s.name}</span></h1><p class="lede">${s.teacher || "Sin responsable"} <span class="tag">${SUBJECT_STATUS[s.status]}</span></p></div>
      <div class="head-tools">${button("Editar", "subject-edit", { ico: "edit", id: s.id, kind: "small" })}${button("Eliminar", "subject-delete", { ico: "trash", kind: "small ghost danger-text", id: s.id })}</div>
    </header>
    <div class="chips" role="navigation" aria-label="Secciones de la materia">
      ${Object.entries(TABS).map(([k, label]) => html`<a href="#/subjects/${s.id}/${k}" data-focus="tab-${k}" ${k === current ? 'aria-current="page"' : ""}>${label}</a>`)}
    </div>
    <div class="tab-panel">${TAB_BODY[current](s)}</div>`;
  }
  var subjectsView = {
    title: "Subjects",
    render: ([id, tab]) => id ? detailView(id, tab) : listView()
  };
  var currentSubjectId = () => location.hash.split("/")[2];
  var splitRef = (el) => el.dataset.id.split(":");
  var subjectActions = () => ({
    "subject-new": () => openSubjectForm(),
    "subject-edit": (el) => openSubjectForm(el.dataset.id),
    "subject-delete": (el) => openDeleteSubject(el.dataset.id),
    "item-new": (el) => openItemForm(currentSubjectId(), el.dataset.id),
    "item-edit": (el) => {
      const [k, id] = splitRef(el);
      openItemForm(currentSubjectId(), k, id);
    },
    "item-toggle": (el) => {
      const [k, id] = splitRef(el);
      attempt(() => toggleSubjectItem(currentSubjectId(), k, id));
    },
    "item-delete": async (el) => {
      const [k, id] = splitRef(el);
      const subjectId = currentSubjectId();
      const item = subjectById(subjectId)?.[k].find((i) => i.id === id);
      if (item && await confirmDialog({ title: `\xBFEliminar este elemento?`, message: `\xAB${item.title || item.text}\xBB se eliminar\xE1 definitivamente.` })) {
        attempt(() => deleteSubjectItem(subjectId, k, id), "Eliminado");
      }
    },
    "item-quick": (form) => {
      const text = form.elements.text.value.trim();
      if (!text) return;
      form.elements.text.value = "";
      attempt(() => saveSubjectItem(currentSubjectId(), form.dataset.key, { text, done: false, doneAt: null }));
    }
  });

  // js/statistics.js
  var ui2 = { range: "week", offset: 0 };
  var RANGES = { week: "Semana", month: "Mes", year: "A\xF1o", all: "Todo" };
  function period() {
    const now = /* @__PURE__ */ new Date();
    if (ui2.range === "week") {
      const start = addDays(weekStart(now), ui2.offset * 7);
      return { from: isoDate(start), to: isoDate(addDays(start, 6)), label: `${shortDate(start)} \u2013 ${shortDate(addDays(start, 6))}` };
    }
    if (ui2.range === "month") {
      const start = new Date(now.getFullYear(), now.getMonth() + ui2.offset, 1);
      return { from: isoDate(start), to: isoDate(new Date(start.getFullYear(), start.getMonth() + 1, 0)), label: capitalize(monthName(start)) };
    }
    if (ui2.range === "year") {
      const y = now.getFullYear() + ui2.offset;
      return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
    }
    return { from: "0000-01-01", to: "9999-12-31", label: "Todo el periodo" };
  }
  function buckets({ from, to }, sessions) {
    const perDay = /* @__PURE__ */ new Map();
    sessions.forEach((s) => {
      const d = isoDate(s.start);
      perDay.set(d, (perDay.get(d) || 0) + s.duration);
    });
    const byMonth = (months) => months.map(({ key, label, title }) => ({
      label,
      title,
      value: [...perDay].filter(([d]) => d.startsWith(key)).reduce((n, [, v]) => n + v, 0)
    }));
    if (ui2.range === "week" || ui2.range === "month") {
      const out = [];
      for (let d = parseDate(from); isoDate(d) <= to; d = addDays(d, 1)) {
        const key = isoDate(d);
        out.push({
          label: ui2.range === "week" ? weekdayName(d).slice(0, 3) : String(d.getDate()),
          title: `${capitalize(weekdayName(d))} ${shortDate(d)}`,
          value: perDay.get(key) || 0
        });
      }
      return out;
    }
    const month = (y, m, withYear) => {
      const d = new Date(y, m, 1);
      return { key: isoDate(d).slice(0, 7), label: withYear ? `${monthShort(d)} ${String(y).slice(2)}` : monthShort(d), title: capitalize(monthName(d)) };
    };
    if (ui2.range === "year") {
      const y = Number(from.slice(0, 4));
      return byMonth(Array.from({ length: 12 }, (_, m) => month(y, m)));
    }
    if (!sessions.length) return [];
    const first = new Date(Math.min(...sessions.map((s) => s.start)));
    const last = new Date(Math.max(Date.now(), ...sessions.map((s) => s.start)));
    const span = (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1;
    if (span > 24) {
      return byMonth(Array.from({ length: last.getFullYear() - first.getFullYear() + 1 }, (_, i) => {
        const y = String(first.getFullYear() + i);
        return { key: y, label: y, title: y };
      }));
    }
    return byMonth(Array.from({ length: span }, (_, i) => month(first.getFullYear(), first.getMonth() + i, true)));
  }
  function niceMax(seconds) {
    const steps = [60, 300, 600, 900, 1800, 3600, 7200, 14400, 21600, 28800, 36e3];
    const found = steps.find((s) => s >= seconds);
    if (found) return found;
    const hours = seconds / 3600;
    const mag = 10 ** Math.floor(Math.log10(hours));
    return [1, 2, 4, 5, 10].map((m) => m * mag).find((v) => v >= hours) * 3600;
  }
  function columnChart(data, label, { highlight } = {}) {
    const max = niceMax(Math.max(...data.map((d) => d.value), 1));
    const every = data.length > 12 ? Math.ceil(data.length / 8) : 1;
    return html`
    <figure class="chart" aria-label="${label}">
      <div class="plot">
        <div class="grid" aria-hidden="true">${[1, 0.5, 0].map((f) => html`<span style="bottom:${f * 100}%"><em>${f ? formatDuration(max * f) : "0"}</em></span>`)}</div>
        <ol class="cols ${data.length > 20 ? "dense" : ""}">${data.map((d, i) => html`
          <li class="${highlight === i ? "is-peak" : ""}">
            <button type="button" class="col" data-tip="${d.title}: ${formatDuration(d.value)}" aria-label="${d.title}: ${formatDuration(d.value)}">
              <span style="height:${d.value ? Math.max(1.5, d.value / max * 100) : 0}%"></span></button>
            <span class="x ${i % every ? "skip" : ""} ${data.length > 7 && i % (every * 2) ? "skip-sm" : ""}" aria-hidden="true">${d.label}</span>
          </li>`)}</ol>
      </div>
    </figure>`;
  }
  var dataTable = (caption, rows) => html`
  <details class="data-table"><summary>Ver como tabla</summary>
    <table><caption class="sr-only">${caption}</caption><thead><tr><th scope="col">Periodo</th><th scope="col">Tiempo</th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><th scope="row">${r.title}</th><td>${formatDuration(r.value)}</td></tr>`)}</tbody></table>
  </details>`;
  function distribution(sessions) {
    const totals = /* @__PURE__ */ new Map();
    sessions.forEach((s) => totals.set(s.subjectId, (totals.get(s.subjectId) || 0) + s.duration));
    const sum = sumSeconds(sessions);
    const rows = [...totals].sort((a, b) => b[1] - a[1]);
    return html`<ul class="hbars">${rows.map(([id, v]) => html`<li>
    <span class="hbar-label">${dot(subjectColor(id))}${subjectName(id)}</span>
    <span class="hbar-value">${formatDuration(v)}<em>${Math.round(v / sum * 100)} %</em></span>
    <span class="hbar"><span style="width:${v / sum * 100}%;background:${subjectColor(id)}"></span></span></li>`)}</ul>`;
  }
  function heatmap() {
    const { sessions, tasks } = getState();
    const today = isoDate();
    const first = addDays(weekStart(), -77);
    const days = Array.from({ length: 84 }, (_, i) => {
      const d = isoDate(addDays(first, i));
      return {
        d,
        seconds: sumSeconds(sessionsBetween(d, d, sessions)),
        done: tasks.filter((t) => t.completedAt && isoDate(t.completedAt) === d).length
      };
    });
    const level = (s) => !s ? 0 : s < 1800 ? 1 : s < 3600 ? 2 : s < 7200 ? 3 : 4;
    const week = days.slice(-7).filter((x) => x.d <= today);
    const active = week.filter((x) => x.seconds || x.done).length;
    return html`
    <p class="hint">Esta semana: ${active} ${active === 1 ? "d\xEDa" : "d\xEDas"} con actividad y ${week.reduce((n, x) => n + x.done, 0)} tareas completadas.</p>
    <div class="heat" role="group" aria-label="Actividad diaria de las últimas 12 semanas">
      <div class="heat-days" aria-hidden="true">${["L", "M", "X", "J", "V", "S", "D"].map((x) => html`<span>${x}</span>`)}</div>
      <div class="heat-grid">${days.map((x) => {
      const tip2 = `${capitalize(weekdayName(x.d))} ${shortDate(x.d)}: ${formatDuration(x.seconds)}, ${x.done} ${x.done === 1 ? "tarea completada" : "tareas completadas"}`;
      return x.d > today ? html`<span class="cell future"></span>` : html`<button type="button" class="cell l${level(x.seconds)} ${x.done ? "has-done" : ""}" data-tip="${tip2}" aria-label="${tip2}" tabindex="-1"></button>`;
    })}</div>
    </div>
    <p class="legend"><span>Menos</span><i class="cell l0"></i><i class="cell l1"></i><i class="cell l2"></i><i class="cell l3"></i><i class="cell l4"></i><span>Más (2 h o más)</span><i class="cell l0 has-done"></i><span>Tareas completadas</span></p>`;
  }
  var stat = (label, value, id) => html`<div class="stat"><dt>${label}</dt><dd data-testid="${id}">${value}</dd></div>`;
  var statisticsView = {
    title: "Statistics",
    render: () => {
      const { sessions, tasks } = getState();
      const head = html`<header class="page-head"><div><h1>Statistics</h1><p class="lede">Lo que dicen tus registros.</p></div></header>`;
      if (!sessions.length && !tasks.length) {
        return html`${head}${emptyState2({ art: "stats", title: "A\xFAn no hay nada que medir", text: "Registra una sesi\xF3n de estudio o crea una tarea y aqu\xED ver\xE1s c\xF3mo evoluciona tu tiempo.", action: html`<a class="btn primary" href="#/tools/timer">${icon("timer", 16)}<span>Abrir cronómetro</span></a>` })}`;
      }
      const totals = studyTotals();
      const p = period();
      const inPeriod = sessionsBetween(p.from, p.to, sessions);
      const periodTasks = tasks.filter((t) => t.date >= p.from && t.date <= p.to);
      const counts = taskCounts(periodTasks);
      const series = buckets(p, inPeriod);
      const weekdays = Array.from({ length: 7 }, (_, i) => {
        const name = capitalize(weekdayName(addDays(new Date(2024, 0, 1), i)));
        const value = sumSeconds(inPeriod.filter((s) => (new Date(s.start).getDay() + 6) % 7 === i));
        return { label: name.slice(0, 3), title: name, value };
      });
      const best = weekdays.reduce((b, d, i) => d.value > weekdays[b].value ? i : b, 0);
      const noTime = html`<div class="chart-empty"><img src="assets/images/empty-stats.svg" alt="" width="120" height="84"><p>Sin tiempo registrado en este periodo.</p></div>`;
      return html`${head}
      <dl class="stats" aria-label="Tiempo de estudio">
        ${stat("Hoy", formatDuration(totals.today), "st-today")}
        ${stat("Esta semana", formatDuration(totals.week), "st-week")}
        ${stat("Este mes", formatDuration(totals.month), "st-month")}
        ${stat("Total", formatDuration(totals.total), "st-total")}
      </dl>

      <div class="toolbar period-bar">
        <div class="tabs" role="group" aria-label="Periodo">${Object.entries(RANGES).map(([k, l]) => html`<button type="button" data-action="stats-range" data-id="${k}" data-focus="range-${k}" aria-pressed="${ui2.range === k ? "true" : "false"}">${l}</button>`)}</div>
        ${ui2.range !== "all" ? html`<div class="week-nav">
          ${iconButton("Periodo anterior", "stats-prev", "left")}<strong aria-live="polite">${p.label}</strong>${iconButton("Periodo siguiente", "stats-next", "right")}
          ${ui2.offset !== 0 && button("Actual", "stats-now", { kind: "small" })}</div>` : html`<strong>${p.label}</strong>`}
      </div>

      <section class="block"><h2>Tareas del periodo</h2>
        <dl class="stats small">
          ${stat("Completadas", counts.done, "st-done")}
          ${stat("Pendientes", counts.pending, "st-pending")}
          ${stat("Finalizaci\xF3n", counts.percent === null ? "\u2014" : `${counts.percent} %`, "st-percent")}
          ${stat("Tiempo en el periodo", formatDuration(sumSeconds(inPeriod)), "st-period")}
        </dl>
        <p class="hint">Se cuentan las tareas cuya fecha cae dentro del periodo.</p>
      </section>

      <section class="block"><h2>Evolución del tiempo de estudio</h2>
        ${inPeriod.length ? html`${columnChart(series, "Tiempo de estudio a lo largo del periodo")}${dataTable("Evoluci\xF3n", series)}` : noTime}
      </section>

      <div class="columns even">
        <section class="block"><h2>Distribución por materias</h2>${inPeriod.length ? distribution(inPeriod) : noTime}</section>
        <section class="block"><h2>Días más productivos</h2>
          ${inPeriod.length ? html`<p class="hint">${weekdays[best].title} acumula más tiempo: ${formatDuration(weekdays[best].value)}.</p>
            ${columnChart(weekdays, "Tiempo total por d\xEDa de la semana", { highlight: best })}${dataTable("Por d\xEDa de la semana", weekdays)}` : noTime}
        </section>
      </div>

      <section class="block"><h2>Actividad semanal</h2><div class="heat-card">${heatmap()}</div></section>`;
    }
  };
  var statsActions = (rerender) => {
    const set = (patch) => {
      Object.assign(ui2, patch);
      rerender();
    };
    return {
      "stats-range": (el) => set({ range: el.dataset.id, offset: 0 }),
      "stats-prev": () => set({ offset: ui2.offset - 1 }),
      "stats-next": () => set({ offset: ui2.offset + 1 }),
      "stats-now": () => set({ offset: 0 })
    };
  };

  // js/app.js
  var ROUTES = {
    overview: { view: overviewView, label: "Overview", short: "Overview", icon: "overview" },
    planner: { view: plannerView, label: "Weekly Planner", short: "Planner", icon: "planner" },
    subjects: { view: subjectsView, label: "Subjects", short: "Subjects", icon: "subjects" },
    statistics: { view: statisticsView, label: "Statistics", short: "Stats", icon: "stats" },
    tools: { view: toolsView, label: "Tools", short: "Tools", icon: "tools" }
  };
  var main = document.getElementById("main");
  var nav = document.getElementById("nav");
  var tip = document.getElementById("tip");
  var renderedDay = isoDate();
  var renderedHour = (/* @__PURE__ */ new Date()).getHours();
  var renderedRoute = "";
  var route = () => {
    const [name, ...params] = location.hash.replace(/^#\/?/, "").split("/");
    return ROUTES[name] ? { name, params } : { name: "overview", params: [] };
  };
  nav.innerHTML = String(html`
  <a class="brand" href="#/overview" aria-label="fōlio., ir a Overview">
    <img class="logo-light" src="assets/logo/folio-logo-on-light.svg" alt="fōlio." width="104" height="49">
    <img class="logo-dark" src="assets/logo/folio-logo-on-dark.svg" alt="fōlio." width="104" height="49">
  </a>
  <i class="lens" aria-hidden="true"></i>
  ${Object.entries(ROUTES).map(([key, r]) => html`<a href="#/${key}" data-route="${key}">${icon(r.icon, 25)}<span class="long">${r.label}</span><span class="short">${r.short}</span></a>`)}
  <div class="nav-foot">
    <p class="descriptor">Your personal workspace.</p>
    <button type="button" data-action="settings">${icon("settings", 21)}<span>Ajustes</span></button>
  </div>`);
  var dark = matchMedia("(prefers-color-scheme: dark)");
  function applyTheme() {
    const { theme, mode } = getState().settings;
    const isDark = mode === "dark" || mode === "auto" && dark.matches;
    document.documentElement.dataset.t = theme;
    document.documentElement.dataset.m = isDark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#000000" : "#F2F2F7");
  }
  dark.addEventListener("change", applyTheme);
  function openSettings() {
    const { settings } = getState();
    openModal({
      title: "Ajustes",
      submitLabel: "Listo",
      body: html`<div class="form-grid">
      ${field("Tu nombre", input("name", settings.name, { max: 60, placeholder: "C\xF3mo quieres que te salude" }))}
      <fieldset class="field swatches"><legend class="field-label">Color</legend><div>
        ${Object.entries(THEMES).map(([key, t]) => html`<label title="${t.label}"><input type="radio" name="theme" value="${key}" ${key === settings.theme ? "checked" : ""}><span style="background:${t.tint}"></span><span class="sr-only">${t.label}</span></label>`)}
      </div></fieldset>
      <fieldset class="field segmented"><legend class="field-label">Apariencia</legend><div>
        ${Object.entries(MODES).map(([key, label]) => html`<label><input type="radio" name="mode" value="${key}" ${key === settings.mode ? "checked" : ""}><span>${label}</span></label>`)}
      </div></fieldset>
    </div>
    <p class="hint">Los ajustes se guardan en este dispositivo, igual que el resto de tus datos.</p>`,
      onSubmit: (v) => {
        attempt(() => commit((s) => {
          s.settings.name = v.name.slice(0, 60) || s.settings.name;
          s.settings.theme = Object.hasOwn(THEMES, v.theme) ? v.theme : s.settings.theme;
          s.settings.mode = Object.hasOwn(MODES, v.mode) ? v.mode : s.settings.mode;
        }));
      }
    });
  }
  function render() {
    const { name, params } = route();
    const { view } = ROUTES[name];
    const focused = document.activeElement?.closest?.("#main") ? document.activeElement : null;
    const focusKey = focused?.dataset.focus;
    const caret = focused && "selectionStart" in focused ? focused.selectionStart : null;
    const opened = [...main.querySelectorAll("details")].map((d) => d.open);
    hideTip();
    main.classList.toggle("an", renderedRoute !== name + params[0]);
    renderedRoute = name + params[0];
    applyTheme();
    try {
      main.innerHTML = String(view.render(params));
    } catch (error) {
      console.error(error);
      main.innerHTML = String(html`<div class="empty" role="alert"><h3>No se ha podido mostrar esta pantalla</h3><p>Tus datos siguen guardados. Recarga la página o exporta una copia desde <a href="#/tools/backup">Backup</a>.</p></div>`);
    }
    main.querySelectorAll("details").forEach((d, i) => {
      if (opened[i]) d.open = true;
    });
    if (focusKey) {
      const target = main.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`);
      target?.focus({ preventScroll: true });
      if (target && caret !== null) try {
        target.setSelectionRange(caret, caret);
      } catch {
      }
    }
    nav.querySelectorAll("a[data-route]").forEach((a) => {
      if (a.dataset.route === name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    nav.style.setProperty("--k", Object.keys(ROUTES).indexOf(name));
    main.querySelector(".chips [aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
    document.title = `${view.title} \xB7 f\u014Dlio.`;
    renderedDay = isoDate();
    renderedHour = (/* @__PURE__ */ new Date()).getHours();
    tick();
  }
  var actions = {
    ...overviewActions(render),
    ...taskActions(render),
    ...subjectActions(),
    ...statsActions(render),
    ...toolActions(render),
    ...timerActions(),
    settings: openSettings
  };
  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (el) actions[el.dataset.action]?.(el, event);
  });
  for (const [type, attr] of [["change", "change"], ["input", "input"]]) {
    document.addEventListener(type, (event) => {
      const el = event.target.closest(`[data-${attr}]`);
      if (el) actions[el.dataset[attr]]?.(el, event);
    });
  }
  document.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-submit]");
    if (!form) return;
    event.preventDefault();
    actions[form.dataset.submit]?.(form, event);
  });
  function showTip(el) {
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    tip.style.left = `${Math.min(Math.max(8, r.left + r.width / 2 - w / 2), document.documentElement.clientWidth - w - 8)}px`;
    tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 6)}px`;
  }
  function hideTip() {
    tip.hidden = true;
  }
  for (const type of ["pointerover", "focusin", "click"]) {
    document.addEventListener(type, (e) => {
      const el = e.target.closest?.("[data-tip]");
      if (el) showTip(el);
      else hideTip();
    });
  }
  window.addEventListener("scroll", hideTip, { passive: true });
  var baseTitle = () => `${ROUTES[route().name].view.title} \xB7 f\u014Dlio.`;
  function tick() {
    const running = paintClock();
    document.title = running ? `${running} \xB7 f\u014Dlio.` : baseTitle();
  }
  setInterval(tick, 250);
  function checkClock() {
    const stale = isoDate() !== renderedDay || route().name === "overview" && (/* @__PURE__ */ new Date()).getHours() !== renderedHour;
    if (stale && !document.querySelector("dialog[open]")) render();
  }
  setInterval(checkClock, 3e4);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (refresh()) render();
    else checkClock();
    tick();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      refresh();
      render();
    }
  });
  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo(0, 0);
    if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest("#nav")) {
      main.focus({ preventScroll: true });
    }
  });
  subscribe(() => render());
  document.querySelector(".skip")?.addEventListener("click", (e) => {
    e.preventDefault();
    main.focus();
  });
  render();
  document.documentElement.classList.add("ready");
  issues.forEach((message) => {
    const banner = document.createElement("p");
    banner.className = "banner";
    banner.setAttribute("role", "alert");
    banner.textContent = message;
    document.getElementById("banners").append(banner);
  });
  window.addEventListener("error", () => toast("Ha ocurrido un error inesperado. Tus datos guardados no se ven afectados.", "error"));
  if (getState().tasks.length || getState().subjects.length) navigator.storage?.persist?.().catch(() => {
  });
  if ("serviceWorker" in navigator && window.isSecureContext && /^https?:/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch((e) => console.warn("Service worker no registrado:", e));
    });
  }
})();
