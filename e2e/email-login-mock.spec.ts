// Mock (solo API): /login, reenvío de verificación, /forgot-password y registro de peticiones (demos-email-login)
import { expect, test, type APIRequestContext } from "@playwright/test";
import { unsignedJwt } from "./fixtures";

const API = "http://localhost:8011/api/v1";
const LOG = "http://localhost:8011/__mock/requests";
const PW = "mock-password1";
const RESEND_PATH = "/api/v1/users/me/email-verification";
const FORGOT_PATH = "/api/v1/forgot-password";

function login(request: APIRequestContext, data: Record<string, unknown>) {
  return request.post(`${API}/login`, { data });
}

function resend(request: APIRequestContext, token: string | null, data: Record<string, unknown> = { site: "es" }) {
  return request.post(`${API}/users/me/email-verification`, {
    data,
    headers: token === null ? {} : { Authorization: `Bearer ${token}` },
  });
}

function forgot(request: APIRequestContext, data: Record<string, unknown>) {
  return request.post(`${API}/forgot-password`, { data });
}

async function limitedToken(request: APIRequestContext, local: string): Promise<string> {
  const res = await login(request, { email: `${local}@example.com`, password: PW });
  expect(res.status()).toBe(403);
  return (await res.json()).token;
}

async function logCount(request: APIRequestContext, path: string): Promise<number> {
  const res = await request.get(`${LOG}?path=${encodeURIComponent(path)}`);
  expect(res.status()).toBe(200);
  return (await res.json()).requests.length;
}

// Registra una cuenta de España con /register/email (queda sin verificar)
async function registerEs(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API}/register/email`, {
    data: {
      site: "es",
      nombre: "Ana",
      email,
      fnace: "2000-01-02",
      cp: "28001",
      profesional: false,
      permiso: "B",
      platform: "web",
      password,
      password_confirmation: password,
      legon: true,
      pubon: false,
    },
  });
  expect(res.status()).toBe(201);
}

test("login verificado → 200 y la sesión sirve para /logout", async ({ request }) => {
  const res = await login(request, { email: "mock-login@example.com", password: PW });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.id).toBe(9201);
  expect(typeof body.token).toBe("string");
  const out = await request.post(`${API}/logout`, { headers: { Authorization: `Bearer ${body.token}` } });
  expect(out.status()).toBe(204);
});

test("login: contraseña incorrecta y email desconocido → 401 código 10", async ({ request }) => {
  for (const data of [
    { email: "mock-login@example.com", password: "otra" },
    { email: `nadie-${Date.now()}@example.com`, password: PW },
  ]) {
    const res = await login(request, data);
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ code: 10, message: "Credenciales incorrectas" });
  }
});

test("login 422 juntos con los textos del backend", async ({ request }) => {
  const empty = await login(request, {});
  expect(empty.status()).toBe(422);
  expect(await empty.json()).toEqual({
    message: "El email es obligatorio (y 1 error más)",
    errors: { email: ["El email es obligatorio"], password: ["El campo contraseña es obligatorio. "] },
  });
  const bad = await login(request, { email: "sin-arroba", password: "x" });
  expect(await bad.json()).toEqual({
    message: "El formato del email no es correcto",
    errors: { email: ["El formato del email no es correcto"] },
  });
  const noPw = await login(request, { email: "a@b.c", password: "" });
  expect((await noPw.json()).errors).toEqual({ password: ["El campo contraseña es obligatorio. "] });
});

test("login con email con espacios y mayúsculas encuentra la cuenta", async ({ request }) => {
  const res = await login(request, { email: " MOCK-LOGIN@Example.com ", password: PW });
  expect(res.status()).toBe(200);
});

test("login 429 y 500", async ({ request }) => {
  const thr = await login(request, { email: "mock-login-429@example.com", password: "x" });
  expect(thr.status()).toBe(429);
  expect(await thr.json()).toEqual({ message: "Too Many Attempts." });
  const err = await login(request, { email: "mock-login-500@example.com", password: "x" });
  expect(err.status()).toBe(500);
});

test("no verificado: 403 sin id; el token solo sirve para el reenvío", async ({ request }) => {
  const res = await login(request, { email: "mock-unverified@example.com", password: PW });
  expect(res.status()).toBe(403);
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["code", "message", "token"]);
  expect(body.code).toBe(11);
  const sent = await resend(request, body.token);
  expect(sent.status()).toBe(204);
  expect(await sent.text()).toBe("");
  const out = await request.post(`${API}/logout`, { headers: { Authorization: `Bearer ${body.token}` } });
  expect(out.status()).toBe(403);
  expect((await out.json()).code).toBe(11);
});

test("reenvío: 400 código 12, 429 y 500 por escenario", async ({ request }) => {
  const activated = await resend(request, await limitedToken(request, "mock-unverified-activated"));
  expect(activated.status()).toBe(400);
  expect(await activated.json()).toEqual({ code: 12, message: "Cuenta ya activada" });
  expect((await resend(request, await limitedToken(request, "mock-unverified-429"))).status()).toBe(429);
  expect((await resend(request, await limitedToken(request, "mock-unverified-500"))).status()).toBe(500);
});

test("reenvío: sin Bearer o desconocido → 401 código 13; sin site → 422; token de sesión → 400", async ({ request }) => {
  for (const token of [null, "desconocido"]) {
    const res = await resend(request, token);
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ code: 13, message: "No autenticado" });
  }
  const noSite = await resend(request, await limitedToken(request, "mock-unverified"), {});
  expect(noSite.status()).toBe(422);
  const session = (await (await login(request, { email: "mock-login@example.com", password: PW })).json()).token;
  const verified = await resend(request, session);
  expect(verified.status()).toBe(400);
  expect((await verified.json()).code).toBe(12);
});

test("cuenta creada con /register/email entra como no verificada", async ({ request }) => {
  const email = `reg-${Date.now()}@example.com`;
  await registerEs(request, email, "secret123");
  const res = await login(request, { email, password: "secret123" });
  expect(res.status()).toBe(403);
  expect((await resend(request, (await res.json()).token)).status()).toBe(204);
  expect((await login(request, { email, password: "otra" })).status()).toBe(401);
});

test("cuenta social (password null) → 401", async ({ request }) => {
  const run = Date.now();
  const email = `social-${run}@example.com`;
  const exchange = await request.post(`${API}/register/google`, {
    data: { id_token: unsignedJwt({ sub: `s-${run}`, email, email_verified: true, name: "X" }), site: "cl", platform: "web" },
  });
  expect(exchange.status()).toBe(202);
  const { registration_token } = await exchange.json();
  const complete = await request.post(`${API}/register/google/complete`, {
    data: { registration_token, site: "cl", platform: "web", permiso: "CHB", legon: true },
  });
  expect(complete.status()).toBe(201);
  expect((await login(request, { email, password: "cualquiera" })).status()).toBe(401);
});

test("registro de peticiones", async ({ request }) => {
  const token = await limitedToken(request, "mock-unverified");
  const before = await logCount(request, RESEND_PATH);
  expect((await resend(request, token)).status()).toBe(204);
  const res = await request.get(`${LOG}?path=${encodeURIComponent(RESEND_PATH)}`);
  const { requests } = await res.json();
  expect(requests.length).toBe(before + 1);
  expect(requests.at(-1)).toEqual({ method: "POST", path: RESEND_PATH, status: 204 });
  const all = await (await request.get(LOG)).text();
  expect(all).not.toContain(token);
});

test("forgot-password: 204 vacío para email existente y desconocido", async ({ request }) => {
  const registered = `fp-${Date.now()}@example.com`;
  await registerEs(request, registered, "secret123");
  for (const email of ["mock-login@example.com", `nadie-${Date.now()}@example.com`, registered]) {
    const res = await forgot(request, { email, site: "es" });
    expect(res.status()).toBe(204);
    expect(await res.text()).toBe("");
  }
});

test("forgot-password: 422 con los textos del backend, ambos campos a la vez", async ({ request }) => {
  const bodies: string[] = [];
  const check = async (data: Record<string, unknown>) => {
    const res = await forgot(request, data);
    expect(res.status()).toBe(422);
    const text = await res.text();
    bodies.push(text);
    return JSON.parse(text);
  };
  expect(await check({ email: "x@y.z", site: "xx" })).toEqual({ message: "Site desconocido.", errors: { site: ["Site desconocido."] } });
  expect((await check({ email: "x@y.z" })).errors).toEqual({ site: ["El campo site es requerido."] });
  expect(await check({ site: "cl" })).toEqual({ message: "El email es necesario.", errors: { email: ["El email es necesario."] } });
  expect((await check({ email: "sin-arroba", site: "cl" })).errors.email).toEqual(["El email debe ser una dirección válida."]);
  expect(await check({})).toEqual({
    message: "El email es necesario. (y 1 error más)",
    errors: { email: ["El email es necesario."], site: ["El campo site es requerido."] },
  });
  for (const body of bodies) expect(body).not.toContain("No existe");
});

test("forgot-password: 429 y 500 por escenario", async ({ request }) => {
  const thr = await forgot(request, { email: "mock-forgot-429@example.com", site: "es" });
  expect(thr.status()).toBe(429);
  expect(await thr.json()).toEqual({ message: "Too Many Attempts." });
  expect((await forgot(request, { email: "mock-forgot-500@example.com", site: "es" })).status()).toBe(500);
});

test("forgot-password queda en el registro", async ({ request }) => {
  const email = `log-${Date.now()}@example.com`;
  const before = await logCount(request, FORGOT_PATH);
  await forgot(request, { email, site: "es" });
  expect(await logCount(request, FORGOT_PATH)).toBe(before + 1);
  await forgot(request, { email, site: "cl" });
  expect(await logCount(request, FORGOT_PATH)).toBe(before + 2);
  expect(await (await request.get(LOG)).text()).not.toContain(email);
});
