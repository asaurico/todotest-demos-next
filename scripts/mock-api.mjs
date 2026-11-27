// Servidor mock de los endpoints de registro por email para es, cl y fl
// (contratos congelados: multi-country-signup §5.2, §5.3, §12.4; cl-us-email-signup §5, §13;
// email-signup-permiso-step2 §5: el permiso solo se valida en el registro final).
// Sin dependencias: solo node:http. Nunca registra cuerpos (datos personales).
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_API_PORT ?? 8001);
const BASE = "/api/v1";
const VALIDATE_PATH = `${BASE}/register/email/validate`;
const REGISTER_PATH = `${BASE}/register/email`;

// Límites por IP en ventana deslizante de 60 s (spec §12.4 y §13 A2)
const LIMITS = { [VALIDATE_PATH]: 20, [REGISTER_PATH]: 20 };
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
  "Access-Control-Allow-Headers": "Content-Type, Accept",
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

// Comprobaciones del paso 1 por sitio (solo simulan al backend); nunca miran el permiso
function validateErrors(b) {
  const errors = {};
  if (b.site === "cl") {
    if (isBlank(b.email)) errors.email = ["El campo email es obligatorio."];
    return errors;
  }
  if (b.site === "fl") {
    if (isBlank(b.email)) errors.email = ["El campo email es obligatorio."];
    if (isBlank(b.tel)) errors.tel = ["El teléfono es necesario."];
    else if (!b.tel.startsWith("+")) errors.tel = ["El teléfono no es válido."];
    return errors;
  }
  for (const field of ["nombre", "email", "fnace", "cp"]) {
    if (isBlank(b[field])) errors[field] = [`El campo ${field} es obligatorio.`];
  }
  if (typeof b.profesional !== "boolean") errors.profesional = ["El campo profesional debe ser verdadero o falso."];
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

function handle(path, b) {
  // Sitio desconocido, ausente o no string: solo el error de site (spec cl-us §13 B2)
  if (typeof b.site !== "string" || !SITES.includes(b.site)) {
    return [422, invalid({ site: ["Site desconocido."] })];
  }
  const who = localPart(b.email);
  if (who === "mock-429") return [429, { message: "Too Many Attempts." }];
  if (who === "mock-500") return [500, { code: "REG-001", message: "Error interno" }];
  const errors = validateErrors(b);
  if (who === "mock-taken") errors.email = ["El email ya está registrado."];

  if (path === VALIDATE_PATH) {
    return Object.keys(errors).length ? [422, invalid(errors)] : [204, undefined];
  }

  // Registro final (pubon, nombre y cesion se ignoran en cl/fl)
  if (Object.keys(errors).length === 0) {
    if (who === "mock-late-taken") errors.email = ["El email ya está registrado."];
    if (who === "mock-late-permiso") errors.permiso = [PERMISO_UNKNOWN];
    if (who === "mock-late-tel" && b.site === "fl") errors.tel = ["El teléfono no es válido."];
    if (who === "mock-late-429") return [429, { message: "Too Many Attempts." }];
    if (who === "mock-late-500") return [500, { code: "REG-001", message: "Error interno" }];
  }
  if (!errors.permiso) {
    const permiso = permisoErrors(b);
    if (permiso) errors.permiso = permiso;
  }
  if (typeof b.password !== "string" || b.password === "") {
    errors.password = ["El campo password es obligatorio."];
  } else if (b.password !== b.password_confirmation) {
    errors.password = ["La confirmación no coincide."];
  }
  if (b.legon !== true) errors.legon = ["Debes aceptar la política de privacidad."];
  return Object.keys(errors).length ? [422, invalid(errors)] : [201, { token: "mock-token" }];
}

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
    const [status, payload] = handle(path, body);
    done(status, payload);
  });
});

server.listen(PORT, () => console.log(`Mock API escuchando en http://localhost:${PORT}${BASE}`));
