// Servidor mock de los endpoints de registro por email para es, cl y fl
// (contratos congelados: multi-country-signup §5.2, §5.3, §12.4; cl-us-email-signup §5, §13;
// email-signup-permiso-step2 §5: el permiso solo se valida en el registro final;
// email-signup-final-validation: sin /register/email/validate, el registro es la única validación;
// google-signin: /register/google, /register/google/link y /register/google/complete con el contrato congelado en M2,
// y POST /logout (enmienda A2); apple-signin: /register/apple, /link y /complete con APL-*, nonce obligatorio
// sin verificar, nombre del cuerpo y tokens pendientes ligados al proveedor;
// demos-email-login: /login, /users/me/email-verification con tokens limitados, /forgot-password sin enumeración
// y GET /__mock/requests con el registro de peticiones, solo método, ruta y estado).
// Sin dependencias: solo node:http y node:crypto. Nunca registra cuerpos ni tokens (datos personales).
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.MOCK_API_PORT ?? 8001);
const BASE = "/api/v1";
const REGISTER_PATH = `${BASE}/register/email`;
const GOOGLE_PATH = `${BASE}/register/google`;
const GOOGLE_LINK_PATH = `${BASE}/register/google/link`;
const GOOGLE_COMPLETE_PATH = `${BASE}/register/google/complete`;
const APPLE_PATH = `${BASE}/register/apple`;
const APPLE_LINK_PATH = `${BASE}/register/apple/link`;
const APPLE_COMPLETE_PATH = `${BASE}/register/apple/complete`;
const LOGOUT_PATH = `${BASE}/logout`;
const LOGIN_PATH = `${BASE}/login`;
const EMAIL_VERIFICATION_PATH = `${BASE}/users/me/email-verification`;
const FORGOT_PASSWORD_PATH = `${BASE}/forgot-password`;
// Registro de peticiones para los tests (fuera de /api/v1)
const REQUESTS_PATH = "/__mock/requests";

// Límites por IP y ruta en ventana deslizante de 60 s (spec §12.4 y §13 A2); MOCK_RATE_LIMIT para los e2e
const RATE_LIMIT = Number(process.env.MOCK_RATE_LIMIT ?? 20);
const LIMITS = {
  [REGISTER_PATH]: RATE_LIMIT,
  [GOOGLE_PATH]: RATE_LIMIT,
  [GOOGLE_LINK_PATH]: RATE_LIMIT,
  [GOOGLE_COMPLETE_PATH]: RATE_LIMIT,
  [APPLE_PATH]: RATE_LIMIT,
  [APPLE_LINK_PATH]: RATE_LIMIT,
  [APPLE_COMPLETE_PATH]: RATE_LIMIT,
  [LOGOUT_PATH]: RATE_LIMIT,
  [LOGIN_PATH]: RATE_LIMIT,
  [EMAIL_VERIFICATION_PATH]: RATE_LIMIT,
  [FORGOT_PASSWORD_PATH]: RATE_LIMIT,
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
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

// Cuentas creadas en este proceso (email en minúsculas → {id, password}, compartidas entre proveedores)
// y vínculos sociales (proveedor:sub → id)
const accounts = new Map();
const socialLinks = new Map(); // "proveedor:sub" → id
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

// --- Google (google-signin) y Apple (apple-signin): contrato congelado en M2; el mock nunca verifica JWT ni nonce ---

// TTL de los tokens temporales (15 min por defecto); los escenarios "-expiring" usan 2 s
const GOOGLE_TTL_MS = Number(process.env.MOCK_GOOGLE_TTL_MS ?? 900_000);
const EXPIRING_TTL_MS = 2000;
const PLATFORMS = ["web", "android", "ios"];
const MAX_LINK_FAILURES = 5;

// Textos {code, message} congelados en M2 (google-signin: GOO; apple-signin: APL)
const GOO = {
  "001": [401, "No se ha podido verificar la cuenta de Google"],
  "002": [403, "La cuenta de Google no tiene un email verificado"],
  "003": [401, "Contraseña incorrecta"],
  "004": [410, "La solicitud ha caducado. Vuelve a continuar con Google"],
  "005": [409, "Esta cuenta ya está vinculada a otra cuenta de Google"],
  "006": [409, "Ya existe una cuenta con este email. Vuelve a continuar con Google"],
  500: [500, "Error interno"],
};

const APL = {
  "001": [401, "No se ha podido verificar la cuenta de Apple"],
  "002": [403, "La cuenta de Apple no tiene un email verificado"],
  "003": [401, "Contraseña incorrecta"],
  "004": [410, "La solicitud ha caducado. Vuelve a continuar con Apple"],
  "005": [409, "Esta cuenta ya está vinculada a otra cuenta de Apple"],
  "006": [409, "Ya existe una cuenta con este email. Vuelve a continuar con Apple"],
  500: [500, "Error interno"],
};

// Escenarios fijos por valor exacto de id_token (el sub es el propio valor)
const FIXED_GOOGLE = {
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

// Apple: sin nombre propio (el nombre llega en el cuerpo, solo la primera vez)
const APPLE_NEW_EMAIL = "mock-apple-new@privaterelay.appleid.com";
const FIXED_APPLE = {
  "mock-apple-linked": { outcome: "linked", id: 9101 },
  "mock-apple-link": { outcome: "link", email: "mock-apple-link@example.com", id: 9102, password: "mock-password1" },
  "mock-apple-link-conflict": { outcome: "link", email: "mock-apple-link@example.com", id: 9102, password: "mock-password1", conflict: true },
  "mock-apple-link-expiring": { outcome: "link", email: "mock-apple-link@example.com", id: 9102, password: "mock-password1", ttl: EXPIRING_TTL_MS },
  "mock-apple-new": { outcome: "new", email: APPLE_NEW_EMAIL, name: null, id: 9103 },
  "mock-apple-new-conflict": { outcome: "new", email: APPLE_NEW_EMAIL, name: null, id: 9103, conflict: true },
  "mock-apple-new-expiring": { outcome: "new", email: APPLE_NEW_EMAIL, name: null, id: 9103, ttl: EXPIRING_TTL_MS },
  "mock-apple-unverified": { outcome: "unverified" },
  "mock-apple-429": { outcome: "throttled" },
  "mock-apple-500": { outcome: "error" },
};

// Configuración por proveedor: mismo contrato, códigos y escenarios propios
const PROVIDERS = {
  google: { prefix: "GOO", texts: GOO, fixed: FIXED_GOOGLE },
  apple: { prefix: "APL", texts: APL, fixed: FIXED_APPLE },
};

function errorOf(provider, code) {
  const { prefix, texts } = PROVIDERS[provider];
  const [status, message] = texts[code];
  return [status, { code: `${prefix}-${code}`, message }];
}

// Clave por proveedor y sub: el mismo sub en Google y Apple son identidades distintas
function identityKey(provider, sub) {
  return `${provider}:${sub}`;
}

// Tokens temporales pendientes (token → fila) e índice por proveedor+sub: un nuevo intercambio reemplaza el anterior
const pending = new Map();
const pendingBySub = new Map();

function dropPendingForSub(provider, sub) {
  const key = identityKey(provider, sub);
  const token = pendingBySub.get(key);
  if (token) pending.delete(token);
  pendingBySub.delete(key);
}

function pendingNameFor(provider, sub) {
  const token = pendingBySub.get(identityKey(provider, sub));
  const row = token ? pending.get(token) : null;
  return row && row.purpose === "register" ? row.name : null;
}

function createPending(row, ttl) {
  dropPendingForSub(row.provider, row.sub);
  const token = randomBytes(32).toString("hex"); // 64 caracteres
  // Validez con reloj monótono (el reloj de pared puede derivar respecto a los temporizadores, p. ej. en WSL);
  // expires_at se informa en hora UTC de pared
  pending.set(token, { ...row, failedAttempts: 0, deadline: performance.now() + ttl });
  pendingBySub.set(identityKey(row.provider, row.sub), token);
  return { token, expiresAt: new Date(Date.now() + ttl).toISOString() };
}

function deletePending(token) {
  const row = pending.get(token);
  if (row && pendingBySub.get(identityKey(row.provider, row.sub)) === token) {
    pendingBySub.delete(identityKey(row.provider, row.sub));
  }
  pending.delete(token);
}

// Fila válida para ese propósito y proveedor (la caducidad se comprueba al leer).
// Un token de otro proveedor no es válido aquí pero no se consume (decisión M2 de apple-signin)
function validPending(token, purpose, provider) {
  const row = pending.get(token);
  if (!row) return null;
  if (row.deadline <= performance.now()) {
    deletePending(token);
    return null;
  }
  return row.purpose === purpose && row.provider === provider ? row : null;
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
  // Token limitado de un 403 de /login: no sirve para cerrar sesión (como Laravel)
  if (match && limited.has(match[1])) return [403, { code: 11, message: "Email no verificado" }];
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

// Nombre de pendiente: recortado a 100; vacío o solo espacios → null
function pendingName(name) {
  if (typeof name !== "string") return null;
  const trimmed = name.trim();
  return trimmed ? trimmed.slice(0, 100) : null;
}

// Google toma el nombre del token; Apple, del cuerpo (o el del pendiente anterior del mismo sub)
function registerName(provider, b, claimsName, sub) {
  if (provider === "google") return typeof claimsName === "string" && claimsName.trim() !== "" ? claimsName.slice(0, 100) : null;
  return pendingName(b.name) ?? pendingNameFor(provider, sub);
}

// POST /register/{google|apple}: site → errores de campos juntos → token
function makeExchange(provider) {
  return (b) => {
    if (invalidSite(b.site)) return [422, invalid({ site: ["Site desconocido."] })];
    const errors = {};
    if (isBlank(b.id_token)) errors.id_token = ["El campo id token es obligatorio."];
    if (provider === "apple" && isBlank(b.nonce)) errors.nonce = ["El campo nonce es obligatorio."];
    if (isBlank(b.platform)) errors.platform = ["El campo platform es obligatorio."];
    else if (!PLATFORMS.includes(b.platform)) errors.platform = ["Plataforma desconocida."];
    if (provider === "apple" && b.name !== undefined && b.name !== null && typeof b.name !== "string") {
      errors.name = ["El campo name debe ser una cadena de texto."];
    }
    if (Object.keys(errors).length) return [422, invalid(errors)];

    // Solo claves propias (nunca __proto__, constructor…)
    const table = PROVIDERS[provider].fixed;
    const fixed = Object.hasOwn(table, b.id_token) ? table[b.id_token] : null;
    if (fixed) return exchangeFixed(provider, b, fixed);

    // Modo con estado: payload sin verificar de un token real del proveedor
    const claims = decodeJwt(b.id_token);
    if (!claims || isBlank(claims.sub) || isBlank(claims.email)) return errorOf(provider, "001");
    if (claims.email_verified !== true && claims.email_verified !== "true") return errorOf(provider, "002");
    const sub = claims.sub;
    const email = claims.email;
    const linkKey = identityKey(provider, sub);
    if (socialLinks.has(linkKey)) {
      dropPendingForSub(provider, sub);
      return [200, session(socialLinks.get(linkKey))];
    }
    const account = accounts.get(email.toLowerCase());
    if (account) {
      const p = createPending(
        { provider, purpose: "link", sub, email, site: b.site, userId: account.id, password: account.password, stateful: true },
        GOOGLE_TTL_MS,
      );
      return [202, { next: "link", link_token: p.token, expires_at: p.expiresAt, email }];
    }
    const name = registerName(provider, b, claims.name, sub);
    const p = createPending({ provider, purpose: "register", sub, email, name, site: b.site, stateful: true }, GOOGLE_TTL_MS);
    return [202, { next: "complete", registration_token: p.token, expires_at: p.expiresAt, email, name }];
  };
}

function exchangeFixed(provider, b, f) {
  const sub = b.id_token;
  if (f.outcome === "unverified") return errorOf(provider, "002");
  if (f.outcome === "throttled") return [429, { message: "Too Many Attempts." }];
  if (f.outcome === "error") return errorOf(provider, 500);
  if (f.outcome === "linked") {
    dropPendingForSub(provider, sub);
    return [200, session(f.id)];
  }
  const ttl = f.ttl ?? GOOGLE_TTL_MS;
  if (f.outcome === "link") {
    const p = createPending(
      { provider, purpose: "link", sub, email: f.email, site: b.site, userId: f.id, password: f.password, conflict: Boolean(f.conflict) },
      ttl,
    );
    return [202, { next: "link", link_token: p.token, expires_at: p.expiresAt, email: f.email }];
  }
  const name = provider === "apple" ? registerName(provider, b, null, sub) : f.name;
  const p = createPending(
    { provider, purpose: "register", sub, email: f.email, name, site: b.site, userId: f.id, conflict: Boolean(f.conflict) },
    ttl,
  );
  return [202, { next: "complete", registration_token: p.token, expires_at: p.expiresAt, email: f.email, name }];
}

// POST /register/{google|apple}/link: token mal formado → 422; sin fila válida → 410; sin contraseña → 422; incorrecta → 401
function makeLink(provider) {
  return (b) => {
    if (!isPendingToken(b.link_token)) return [422, invalid({ link_token: ["El campo link token es obligatorio."] })];
    const row = validPending(b.link_token, "link", provider);
    if (!row) return errorOf(provider, "004");
    if (typeof b.password !== "string" || b.password === "") {
      return [422, invalid({ password: ["El campo password es obligatorio."] })];
    }
    if (row.password === null || b.password !== row.password) {
      row.failedAttempts += 1;
      if (row.failedAttempts >= MAX_LINK_FAILURES) deletePending(b.link_token);
      return errorOf(provider, "003");
    }
    deletePending(b.link_token);
    if (row.conflict) return errorOf(provider, "005");
    // Spec §7.4: el sub ya se vinculó entretanto o el usuario ya tiene otra cuenta de este proveedor → 409
    const linkKey = identityKey(provider, row.sub);
    if (row.stateful && (socialLinks.has(linkKey) || userLinkedTo(provider, row.userId))) return errorOf(provider, "005");
    if (row.stateful) socialLinks.set(linkKey, row.userId);
    return [200, session(row.userId)];
  };
}

function userLinkedTo(provider, userId) {
  for (const [key, id] of socialLinks) {
    if (id === userId && key.startsWith(`${provider}:`)) return true;
  }
  return false;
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

// POST /register/{google|apple}/complete: token → 410 → site desconocido → site distinto → campos
function makeComplete(provider) {
  return (b) => {
    if (!isPendingToken(b.registration_token)) {
      return [422, invalid({ registration_token: ["El campo registration token es obligatorio."] })];
    }
    const row = validPending(b.registration_token, "register", provider);
    if (!row) return errorOf(provider, "004");
    if (invalidSite(b.site)) return [422, invalid({ site: ["Site desconocido."] })];
    if (b.site !== row.site) return [422, invalid({ site: ["El site no coincide con el del registro iniciado."] })];
    const errors = completeFieldErrors(b, row.name === null);
    if (Object.keys(errors).length) return [422, invalid(errors)];
    deletePending(b.registration_token);
    if (row.conflict) return errorOf(provider, "006");
    // Spec §7.4: el email ya existe o el sub ya se vinculó entretanto → 409 (no se crea nada)
    const linkKey = identityKey(provider, row.sub);
    if (row.stateful && (accounts.has(row.email.toLowerCase()) || socialLinks.has(linkKey))) return errorOf(provider, "006");
    const id = row.stateful ? nextUserId++ : row.userId;
    if (row.stateful) {
      accounts.set(row.email.toLowerCase(), { id, password: null });
      socialLinks.set(linkKey, id);
    }
    return [201, session(id)];
  };
}

// --- Inicio de sesión por email (demos-email-login): textos 422 iguales a los del backend (M2-11) ---

const LOGIN_PASSWORD = "mock-password1";

// Escenarios fijos por parte local del email (recortada y en minúsculas, cualquier dominio).
// `resend`: respuesta del reenvío con el token limitado de ese escenario
const FIXED_LOGIN = {
  "mock-login": { outcome: "verified", id: 9201 },
  "mock-unverified": { outcome: "unverified", resend: "sent" },
  "mock-unverified-activated": { outcome: "unverified", resend: "activated" },
  "mock-unverified-429": { outcome: "unverified", resend: "throttled" },
  "mock-unverified-500": { outcome: "unverified", resend: "error" },
  "mock-login-429": { outcome: "throttled" },
  "mock-login-500": { outcome: "error" },
};

const FIXED_FORGOT = {
  "mock-forgot-429": "throttled",
  "mock-forgot-500": "error",
};

// Tokens limitados de un 403 (token → escenario de reenvío): solo los acepta el reenvío
const limited = new Map();

// 422 con la forma del backend: message = primer error (+ " (y N error(es) más)")
function invalidLike(errors) {
  const messages = Object.values(errors).map((list) => list[0]);
  const rest = messages.length - 1;
  const suffix = rest === 0 ? "" : rest === 1 ? " (y 1 error más)" : ` (y ${rest} errores más)`;
  return [422, { message: messages[0] + suffix, errors }];
}

function hasAt(value) {
  return typeof value === "string" && value.includes("@");
}

function normalizedEmail(email) {
  return email.trim().toLowerCase();
}

function fixedFor(table, email) {
  const key = localPart(normalizedEmail(email));
  return Object.hasOwn(table, key) ? table[key] : null;
}

function unverifiedResponse(resend) {
  const token = `mock-limited-${randomBytes(8).toString("hex")}`;
  limited.set(token, resend);
  return [403, { token, code: 11, message: "Email no verificado" }];
}

const WRONG_CREDENTIALS = [401, { code: 10, message: "Credenciales incorrectas" }];

// POST /login: 422 (campos juntos) → escenario fijo → cuenta con estado → 401
function handleLogin(b) {
  const errors = {};
  if (isBlank(b.email)) errors.email = ["El email es obligatorio"];
  else if (!hasAt(b.email)) errors.email = ["El formato del email no es correcto"];
  if (typeof b.password !== "string" || b.password === "") errors.password = ["El campo contraseña es obligatorio. "];
  if (Object.keys(errors).length) return invalidLike(errors);

  const fixed = fixedFor(FIXED_LOGIN, b.email);
  if (fixed) {
    if (fixed.outcome === "throttled") return [429, { message: "Too Many Attempts." }];
    if (fixed.outcome === "error") return [500, { message: "Error interno" }];
    if (b.password !== LOGIN_PASSWORD) return WRONG_CREDENTIALS;
    if (fixed.outcome === "verified") return [200, session(fixed.id)];
    return unverifiedResponse(fixed.resend);
  }
  // Cuentas con estado: las de /register/email nunca están verificadas; las sociales no tienen contraseña
  const account = accounts.get(normalizedEmail(b.email));
  if (!account || account.password === null || account.password !== b.password) return WRONG_CREDENTIALS;
  return unverifiedResponse("sent");
}

// POST /users/me/email-verification: Bearer → site → escenario del token limitado
function handleEmailVerification(b, req) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
  const token = match ? match[1] : null;
  if (token && sessions.has(token)) return [400, { code: 12, message: "Cuenta ya activada" }];
  if (!token || !limited.has(token)) return [401, { code: 13, message: "No autenticado" }];
  if (invalidSite(b.site)) return [422, invalid({ site: ["Site desconocido."] })];
  const resend = limited.get(token);
  if (resend === "activated") return [400, { code: 12, message: "Cuenta ya activada" }];
  if (resend === "throttled") return [429, { message: "Too Many Attempts." }];
  if (resend === "error") return [500, { message: "Error interno" }];
  return [204, undefined];
}

// POST /forgot-password: email y site se validan juntos; entrada válida → siempre 204 (no revela la cuenta)
function handleForgotPassword(b) {
  const errors = {};
  if (isBlank(b.email)) errors.email = ["El email es necesario."];
  else if (!hasAt(b.email)) errors.email = ["El email debe ser una dirección válida."];
  if (b.site === undefined || b.site === null || b.site === "") errors.site = ["El campo site es requerido."];
  else if (invalidSite(b.site)) errors.site = ["Site desconocido."];
  if (Object.keys(errors).length) return invalidLike(errors);
  const fixed = fixedFor(FIXED_FORGOT, b.email);
  if (fixed === "throttled") return [429, { message: "Too Many Attempts." }];
  if (fixed === "error") return [500, { message: "Error interno" }];
  return [204, undefined];
}

// Registro de peticiones (método, ruta, estado), últimas 1000; sin cuerpos, cabeceras ni tokens
const MAX_LOG = 1000;
const requestLog = [];

function logRequest(method, path, status) {
  requestLog.push({ method, path, status });
  if (requestLog.length > MAX_LOG) requestLog.shift();
}

const HANDLERS = {
  [REGISTER_PATH]: handle,
  [GOOGLE_PATH]: makeExchange("google"),
  [GOOGLE_LINK_PATH]: makeLink("google"),
  [GOOGLE_COMPLETE_PATH]: makeComplete("google"),
  [APPLE_PATH]: makeExchange("apple"),
  [APPLE_LINK_PATH]: makeLink("apple"),
  [APPLE_COMPLETE_PATH]: makeComplete("apple"),
  [LOGOUT_PATH]: handleLogout,
  [LOGIN_PATH]: handleLogin,
  [EMAIL_VERIFICATION_PATH]: handleEmailVerification,
  [FORGOT_PASSWORD_PATH]: handleForgotPassword,
};

const server = createServer((req, res) => {
  const [path, query = ""] = (req.url ?? "").split("?");
  const done = (status, body) => {
    console.log(`${req.method} ${path} → ${status}`);
    if (path !== REQUESTS_PATH) logRequest(req.method, path, status);
    send(res, status, body);
  };

  if (req.method === "OPTIONS") return done(204);
  // GET /__mock/requests[?path=<ruta exacta>]: registro de peticiones para contar llamadas en los tests
  if (req.method === "GET" && path === REQUESTS_PATH) {
    const filter = new URLSearchParams(query).get("path");
    return done(200, { requests: filter === null ? requestLog : requestLog.filter((r) => r.path === filter) });
  }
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
