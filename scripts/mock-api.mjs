// Servidor mock de los endpoints de registro ES (contrato congelado, spec §5.2, §5.3 y §12.4).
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

// Comprobaciones del paso 1 (solo simulan al backend)
function step1Errors(b) {
  const errors = {};
  for (const field of ["nombre", "email", "fnace", "cp", "permiso"]) {
    if (typeof b[field] !== "string" || b[field].trim() === "") {
      errors[field] = [`El campo ${field} es obligatorio.`];
    }
  }
  if (typeof b.profesional !== "boolean") errors.profesional = ["El campo profesional debe ser verdadero o falso."];
  return errors;
}

function localPart(email) {
  return typeof email === "string" ? email.split("@")[0] : "";
}

function handle(path, b) {
  const who = localPart(b.email);
  if (who === "mock-429") return [429, { message: "Too Many Attempts." }];
  if (who === "mock-500") return [500, { code: "REG-001", message: "Error interno" }];
  const errors = step1Errors(b);
  if (who === "mock-taken") errors.email = ["El email ya está registrado."];

  if (path === VALIDATE_PATH) {
    return Object.keys(errors).length ? [422, invalid(errors)] : [204, undefined];
  }

  // Registro final
  if (Object.keys(errors).length === 0) {
    if (who === "mock-late-taken") errors.email = ["El email ya está registrado."];
    if (who === "mock-late-429") return [429, { message: "Too Many Attempts." }];
    if (who === "mock-late-500") return [500, { code: "REG-001", message: "Error interno" }];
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
