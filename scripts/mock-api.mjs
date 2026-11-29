// Servidor mock de los endpoints de registro por email para es, cl y fl
// (contratos congelados: multi-country-signup §5.2, §5.3, §12.4; cl-us-email-signup §5, §13;
// email-signup-permiso-step2 §5: el permiso solo se valida en el registro final;
// email-signup-final-validation: sin /register/email/validate, el registro es la única validación;
// google-signin: /register/google, /register/google/link y /register/google/complete con el contrato congelado en M2,
// y POST /logout (enmienda A2)).
// Sin dependencias: solo node:http y node:crypto. Nunca registra cuerpos ni tokens (datos personales).
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.MOCK_API_PORT ?? 8001);
const BASE = "/api/v1";
const REGISTER_PATH = `${BASE}/register/email`;
const GOOGLE_PATH = `${BASE}/register/google`;
const GOOGLE_LINK_PATH = `${BASE}/register/google/link`;
const GOOGLE_COMPLETE_PATH = `${BASE}/register/google/complete`;
const LOGOUT_PATH = `${BASE}/logout`;

// Límites por IP y ruta en ventana deslizante de 60 s (spec §12.4 y §13 A2); MOCK_RATE_LIMIT para los e2e
const RATE_LIMIT = Number(process.env.MOCK_RATE_LIMIT ?? 20);
const LIMITS = {
  [REGISTER_PATH]: RATE_LIMIT,
  [GOOGLE_PATH]: RATE_LIMIT,
  [GOOGLE_LINK_PATH]: RATE_LIMIT,
  [GOOGLE_COMPLETE_PATH]: RATE_LIMIT,
  [LOGOUT_PATH]: RATE_LIMIT,
};
const hits = new Map();

function throttled(path, ip) {
  const key = `${path}|${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > LIMITS[path];
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
};

function send(res, status, body) {
  const headers = { ...CORS };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  res.writeHead(status, headers);
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

function invalid(errors) {
  return { message: "Los datos proporcionados no son válidos.", errors };
}

const SITES = ["es", "cl", "fl"];
// Códigos de permiso válidos por sitio (es: sin X; fl: filas de pais 'us')
const PERMISOS = {
  es: ["B", "A", "AM", "C", "D", "EB", "EC", "ADR", "CAM", "CAV", "COM", "COV", "CON", "REP"],
  cl: ["CHB", "CHC"],
  fl: ["FLD"],
};

// Mensajes 422 de permiso congelados en M2 (email-signup-permiso-step2)
const PERMISO_REQUIRED = "El permiso es necesario.";
const PERMISO_UNKNOWN = "Permiso desconocido.";

function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

// Piezas de reglas por campo (solo simulan al backend), compartidas por /register/email y /register/google/complete
function requireFields(b, fields, errors) {
  for (const field of fields) {
    if (isBlank(b[field])) errors[field] = [`El campo ${field} es obligatorio.`];
  }
}

function telRule(b, errors) {
  if (isBlank(b.tel)) errors.tel = ["El teléfono es necesario."];
  else if (!b.tel.startsWith("+")) errors.tel = ["El teléfono no es válido."];
}

function profesionalRule(b, errors) {
  if (typeof b.profesional !== "boolean") errors.profesional = ["El campo profesional debe ser verdadero o falso."];
}

// Reglas por sitio de los datos personales del registro por email; nunca miran el permiso
function fieldErrors(b) {
  const errors = {};
  if (b.site === "cl") {
    requireFields(b, ["email"], errors);
    return errors;
  }
  if (b.site === "fl") {
    requireFields(b, ["email"], errors);
    telRule(b, errors);
    return errors;
  }
  requireFields(b, ["nombre", "email", "fnace", "cp"], errors);
  profesionalRule(b, errors);
  return errors;
}

// Permiso del registro final (todos los sitios): obligatorio y de la lista del sitio, sin distinguir mayúsculas
function permisoErrors(b) {
  if (isBlank(b.permiso)) return [PERMISO_REQUIRED];
  if (!PERMISOS[b.site].includes(b.permiso.toUpperCase())) return [PERMISO_UNKNOWN];
  return null;
}

function localPart(email) {
  return typeof email === "string" ? email.split("@")[0] : "";
}

// Cuentas creadas en este proceso (email en minúsculas → {id, password}) y vínculos Google (sub → id)
const accounts = new Map();
const googleLinks = new Map();
let nextUserId = 10000;

function handle(b) {
  // Sitio desconocido, ausente o no string: solo el error de site (spec cl-us §13 B2)
  if (typeof b.site !== "string" || !SITES.includes(b.site)) {
    return [422, invalid({ site: ["Site desconocido."] })];
  }
  const who = localPart(b.email);
  if (who === "mock-429") return [429, { message: "Too Many Attempts." }];
  if (who === "mock-500") return [500, { code: "REG-001", message: "Error interno" }];
  // Registro (pubon, nombre y cesion se ignoran en cl/fl)
  const errors = fieldErrors(b);
  if (who === "mock-taken") errors.email = ["El email ya está registrado."];
  if (who === "mock-permiso") errors.permiso = [PERMISO_UNKNOWN];
  if (!errors.permiso) {
    const permiso = permisoErrors(b);
    if (permiso) errors.permiso = permiso;
  }
  if (typeof b.password !== "string" || b.password === "") {
    errors.password = ["El campo password es obligatorio."];
  } else if (b.password !== b.password_confirmation) {
    errors.password = ["La confirmación no coincide."];
  }
  legonRule(b, errors);
  if (Object.keys(errors).length) return [422, invalid(errors)];
  // Cuenta creada: el modo Google con estado la usa para el resultado B (vincular con esta contraseña)
  accounts.set(b.email.toLowerCase(), { id: nextUserId++, password: b.password });
  return [201, { token: "mock-token" }];
}

function legonRule(b, errors) {
  if (b.legon !== true) errors.legon = ["Debes aceptar la política de privacidad."];
}

// --- Google (google-signin): contrato congelado en M2; el mock nunca verifica JWT ---

// TTL de los tokens temporales (15 min por defecto); los escenarios "-expiring" usan 2 s
const GOOGLE_TTL_MS = Number(process.env.MOCK_GOOGLE_TTL_MS ?? 900_000);
const EXPIRING_TTL_MS = 2000;
const PLATFORMS = ["web", "android", "ios"];
const MAX_LINK_FAILURES = 5;

// Textos {code, message} congelados en M2
const GOO = {
  "001": [401, "No se ha podido verificar la cuenta de Google"],
  "002": [403, "La cuenta de Google no tiene un email verificado"],
  "003": [401, "Contraseña incorrecta"],
  "004": [410, "La solicitud ha caducado. Vuelve a continuar con Google"],
  "005": [409, "Esta cuenta ya está vinculada a otra cuenta de Google"],
  "006": [409, "Ya existe una cuenta con este email. Vuelve a continuar con Google"],
  500: [500, "Error interno"],
};

function goo(code) {
  const [status, message] = GOO[code];
  return [status, { code: `GOO-${code}`, message }];
}

// Escenarios fijos por valor exacto de id_token (el sub es el propio valor)
const FIXED = {
  "mock-google-linked": { outcome: "linked", id: 9001 },
  "mock-google-link": { outcome: "link", email: "mock-link@example.com", id: 9002, password: "mock-password1" },
  "mock-google-link-conflict": { outcome: "link", email: "mock-link@example.com", id: 9002, password: "mock-password1", conflict: true },
  "mock-google-link-expiring": { outcome: "link", email: "mock-link@example.com", id: 9002, password: "mock-password1", ttl: EXPIRING_TTL_MS },
  "mock-google-new": { outcome: "new", email: "mock-new@example.com", name: "Usuario Mock", id: 9003 },
  "mock-google-new-noname": { outcome: "new", email: "mock-new@example.com", name: null, id: 9003 },
  "mock-google-new-conflict": { outcome: "new", email: "mock-new@example.com", name: "Usuario Mock", id: 9003, conflict: true },
  "mock-google-new-expiring": { outcome: "new", email: "mock-new@example.com", name: "Usuario Mock", id: 9003, ttl: EXPIRING_TTL_MS },
  "mock-google-unverified": { outcome: "unverified" },
  "mock-google-429": { outcome: "throttled" },
  "mock-google-500": { outcome: "error" },
};

// Tokens temporales pendientes (token → fila) e índice por sub: un nuevo intercambio reemplaza el anterior
const pending = new Map();
const pendingBySub = new Map();

function dropPendingForSub(sub) {
  const token = pendingBySub.get(sub);
  if (token) pending.delete(token);
  pendingBySub.delete(sub);
}

function createPending(row, ttl) {
  dropPendingForSub(row.sub);
  const token = randomBytes(32).toString("hex"); // 64 caracteres
  // Validez con reloj monótono (el reloj de pared puede derivar respecto a los temporizadores, p. ej. en WSL);
  // expires_at se informa en hora UTC de pared
  pending.set(token, { ...row, failedAttempts: 0, deadline: performance.now() + ttl });
  pendingBySub.set(row.sub, token);
  return { token, expiresAt: new Date(Date.now() + ttl).toISOString() };
}

function deletePending(token) {
  const row = pending.get(token);
  if (row && pendingBySub.get(row.sub) === token) pendingBySub.delete(row.sub);
  pending.delete(token);
}

// Fila válida para ese propósito (la caducidad se comprueba al leer)
function validPending(token, purpose) {
  const row = pending.get(token);
  if (!row) return null;
  if (row.deadline <= performance.now()) {
    deletePending(token);
    return null;
  }
  return row.purpose === purpose ? row : null;
}

function isPendingToken(value) {
  return typeof value === "string" && value.length === 64;
}

// Tokens de sesión emitidos por el mock (válidos hasta POST /logout)
const sessions = new Set();

function session(id) {
  const token = `mock-session-${id}-${randomBytes(8).toString("hex")}`;
  sessions.add(token);
  return { id, token };
}

// POST /logout (enmienda A2, como Laravel real): Bearer válido → 204 sin cuerpo y revoca solo ese token;
// sin cabecera, token desconocido o ya revocado → 401 {code: 13}
function handleLogout(_body, req) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
  if (!match || !sessions.has(match[1])) return [401, { code: 13, message: "No autenticado" }];
  sessions.delete(match[1]);
  return [204, undefined];
}

// Payload de un JWT SIN verificar (solo mock); null si no tiene forma de JWT o no decodifica
function decodeJwt(idToken) {
  const parts = idToken.split(".");
  if (parts.length !== 3 || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p))) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload === "object" && payload !== null ? payload : null;
  } catch {
    return null;
  }
}

function invalidSite(site) {
  return typeof site !== "string" || !SITES.includes(site);
}

function googleName(name) {
  return typeof name === "string" && name.trim() !== "" ? name.slice(0, 100) : null;
}

// POST /register/google
function handleGoogleExchange(b) {
  if (invalidSite(b.site)) return [422, invalid({ site: ["Site desconocido."] })];
  const errors = {};
  if (isBlank(b.id_token)) errors.id_token = ["El campo id token es obligatorio."];
  if (isBlank(b.platform)) errors.platform = ["El campo platform es obligatorio."];
  else if (!PLATFORMS.includes(b.platform)) errors.platform = ["Plataforma desconocida."];
  if (Object.keys(errors).length) return [422, invalid(errors)];

  // Solo claves propias (nunca __proto__, constructor…)
  const fixed = Object.hasOwn(FIXED, b.id_token) ? FIXED[b.id_token] : null;
  if (fixed) return exchangeFixed(b, fixed);

  // Modo con estado: payload sin verificar de un token real de Google
  const claims = decodeJwt(b.id_token);
  if (!claims || isBlank(claims.sub) || isBlank(claims.email)) return goo("001");
  if (claims.email_verified !== true && claims.email_verified !== "true") return goo("002");
  const sub = claims.sub;
  const email = claims.email;
  if (googleLinks.has(sub)) {
    dropPendingForSub(sub);
    return [200, session(googleLinks.get(sub))];
  }
  const account = accounts.get(email.toLowerCase());
  if (account) {
    const p = createPending(
      { purpose: "link", sub, email, site: b.site, userId: account.id, password: account.password, stateful: true },
      GOOGLE_TTL_MS,
    );
    return [202, { next: "link", link_token: p.token, expires_at: p.expiresAt, email }];
  }
  const name = googleName(claims.name);
  const p = createPending({ purpose: "register", sub, email, name, site: b.site, stateful: true }, GOOGLE_TTL_MS);
  return [202, { next: "complete", registration_token: p.token, expires_at: p.expiresAt, email, name }];
}

function exchangeFixed(b, f) {
  const sub = b.id_token;
  if (f.outcome === "unverified") return goo("002");
  if (f.outcome === "throttled") return [429, { message: "Too Many Attempts." }];
  if (f.outcome === "error") return goo(500);
  if (f.outcome === "linked") {
    dropPendingForSub(sub);
    return [200, session(f.id)];
  }
  const ttl = f.ttl ?? GOOGLE_TTL_MS;
  if (f.outcome === "link") {
    const p = createPending(
      { purpose: "link", sub, email: f.email, site: b.site, userId: f.id, password: f.password, conflict: Boolean(f.conflict) },
      ttl,
    );
    return [202, { next: "link", link_token: p.token, expires_at: p.expiresAt, email: f.email }];
  }
  const p = createPending(
    { purpose: "register", sub, email: f.email, name: f.name, site: b.site, userId: f.id, conflict: Boolean(f.conflict) },
    ttl,
  );
  return [202, { next: "complete", registration_token: p.token, expires_at: p.expiresAt, email: f.email, name: f.name }];
}

// POST /register/google/link: token mal formado → 422; sin fila válida → 410; sin contraseña → 422; incorrecta → 401
function handleGoogleLink(b) {
  if (!isPendingToken(b.link_token)) return [422, invalid({ link_token: ["El campo link token es obligatorio."] })];
  const row = validPending(b.link_token, "link");
  if (!row) return goo("004");
  if (typeof b.password !== "string" || b.password === "") {
    return [422, invalid({ password: ["El campo password es obligatorio."] })];
  }
  if (row.password === null || b.password !== row.password) {
    row.failedAttempts += 1;
    if (row.failedAttempts >= MAX_LINK_FAILURES) deletePending(b.link_token);
    return goo("003");
  }
  deletePending(b.link_token);
  if (row.conflict) return goo("005");
  // Spec §7.4: el sub ya se vinculó entretanto o el usuario ya tiene otra cuenta de Google → 409
  if (row.stateful && (googleLinks.has(row.sub) || [...googleLinks.values()].includes(row.userId))) return goo("005");
  if (row.stateful) googleLinks.set(row.sub, row.userId);
  return [200, session(row.userId)];
}

// Reglas de "Completa el registro" por sitio: las del registro por email sin email ni contraseñas
function completeFieldErrors(b, askNombre) {
  const errors = {};
  if (b.site === "es") {
    requireFields(b, askNombre ? ["nombre", "fnace", "cp"] : ["fnace", "cp"], errors);
    profesionalRule(b, errors);
    if (typeof b.pubon !== "boolean") errors.pubon = ["El campo pubon debe ser verdadero o falso."];
  }
  if (b.site === "fl") telRule(b, errors);
  const permiso = permisoErrors(b);
  if (permiso) errors.permiso = permiso;
  legonRule(b, errors);
  return errors;
}

// POST /register/google/complete: token → 410 → site desconocido → site distinto → campos
function handleGoogleComplete(b) {
  if (!isPendingToken(b.registration_token)) {
    return [422, invalid({ registration_token: ["El campo registration token es obligatorio."] })];
  }
  const row = validPending(b.registration_token, "register");
  if (!row) return goo("004");
  if (invalidSite(b.site)) return [422, invalid({ site: ["Site desconocido."] })];
  if (b.site !== row.site) return [422, invalid({ site: ["El site no coincide con el del registro iniciado."] })];
  const errors = completeFieldErrors(b, row.name === null);
  if (Object.keys(errors).length) return [422, invalid(errors)];
  deletePending(b.registration_token);
  if (row.conflict) return goo("006");
  // Spec §7.4: el email ya existe o el sub ya se vinculó entretanto → 409 (no se crea nada)
  if (row.stateful && (accounts.has(row.email.toLowerCase()) || googleLinks.has(row.sub))) return goo("006");
  const id = row.stateful ? nextUserId++ : row.userId;
  if (row.stateful) {
    accounts.set(row.email.toLowerCase(), { id, password: null });
    googleLinks.set(row.sub, id);
  }
  return [201, session(id)];
}

const HANDLERS = {
  [REGISTER_PATH]: handle,
  [GOOGLE_PATH]: handleGoogleExchange,
  [GOOGLE_LINK_PATH]: handleGoogleLink,
  [GOOGLE_COMPLETE_PATH]: handleGoogleComplete,
  [LOGOUT_PATH]: handleLogout,
};

const server = createServer((req, res) => {
  const path = (req.url ?? "").split("?")[0];
  const done = (status, body) => {
    console.log(`${req.method} ${path} → ${status}`);
    send(res, status, body);
  };

  if (req.method === "OPTIONS") return done(204);
  if (req.method !== "POST" || !(path in LIMITS)) return done(404, {});

  const ip = req.socket.remoteAddress ?? "unknown";
  if (throttled(path, ip)) return done(429, { message: "Too Many Attempts." });

  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    let body;
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      body = {};
    }
    if (typeof body !== "object" || body === null) body = {};
    const [status, payload] = HANDLERS[path](body, req);
    done(status, payload);
  });
});

server.listen(PORT, () => console.log(`Mock API escuchando en http://localhost:${PORT}${BASE}`));
