// Tests unitarios del contrato de inicio de sesión, reenvío de verificación y recuperación (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/contract.ts";

// Stub de fetch que registra la llamada y responde con estado y cuerpo dados
function stub(status, body) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return new Response(body === "" ? null : body, { status });
  };
  fn.calls = calls;
  return fn;
}

// Stub que nunca responde; rechaza con AbortError cuando se aborta la señal
function hang() {
  const calls = [];
  const fn = (url, init) => {
    calls.push({ url, init });
    return new Promise((_, reject) => {
      init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    });
  };
  fn.calls = calls;
  return fn;
}

test("buildLoginPayload envía solo email y password tal cual", () => {
  assert.deepEqual(c.buildLoginPayload(" A@b.c ", ""), { email: " A@b.c ", password: "" });
});

test("buildEmailVerificationPayload envía solo site", () => {
  assert.deepEqual(c.buildEmailVerificationPayload("cl"), { site: "cl" });
});

test("interpretLogin 200", () => {
  assert.deepEqual(c.interpretLogin(200, { id: 7, token: "t" }), { kind: "session", session: { id: 7, token: "t" } });
  assert.deepEqual(c.interpretLogin(200, { id: "7", token: "t" }), { kind: "generic" });
  assert.deepEqual(c.interpretLogin(200, { id: 7 }), { kind: "generic" });
  assert.deepEqual(c.interpretLogin(200, null), { kind: "generic" });
});

test("interpretLogin 401", () => {
  assert.deepEqual(c.interpretLogin(401, { code: 10, message: "Credenciales incorrectas" }), {
    kind: "wrongCredentials",
    message: "Credenciales incorrectas",
  });
  assert.deepEqual(c.interpretLogin(401, null), { kind: "wrongCredentials", message: null });
});

test("interpretLogin 403", () => {
  assert.deepEqual(c.interpretLogin(403, { token: "L", code: 11, message: "Email no verificado" }), {
    kind: "unverified",
    token: "L",
    message: "Email no verificado",
  });
  for (const body of [{ code: 11 }, { token: "", code: 11 }, { token: "L", code: 13 }, null]) {
    assert.deepEqual(c.interpretLogin(403, body), { kind: "generic" });
  }
});

test("interpretLogin 422/429/otros", () => {
  assert.deepEqual(c.interpretLogin(422, { errors: { email: ["x"] } }), { kind: "fields", errors: { email: ["x"] } });
  assert.deepEqual(c.interpretLogin(422, {}), { kind: "generic" });
  assert.deepEqual(c.interpretLogin(429, { message: "Too Many Attempts." }), { kind: "throttled" });
  assert.deepEqual(c.interpretLogin(500, null), { kind: "generic" });
  assert.deepEqual(c.interpretLogin(418, {}), { kind: "generic" });
});

test("interpretEmailVerification", () => {
  assert.deepEqual(c.interpretEmailVerification(204, null), { kind: "sent" });
  assert.deepEqual(c.interpretEmailVerification(400, { code: 12 }), { kind: "alreadyVerified" });
  assert.deepEqual(c.interpretEmailVerification(400, { code: 1 }), { kind: "generic" });
  assert.deepEqual(c.interpretEmailVerification(401, null), { kind: "expired" });
  assert.deepEqual(c.interpretEmailVerification(429, null), { kind: "throttled" });
  assert.deepEqual(c.interpretEmailVerification(422, { errors: { site: ["x"] } }), { kind: "generic" });
  assert.deepEqual(c.interpretEmailVerification(500, null), { kind: "generic" });
});

test("postJsonWith añade cabeceras extra", async () => {
  const f = stub(204, "");
  const out = await c.postJsonWith(
    "http://x/api/",
    c.EMAIL_VERIFICATION_PATH,
    { site: "es" },
    f,
    c.interpretEmailVerification,
    { Authorization: "Bearer L" },
  );
  assert.deepEqual(out, { kind: "sent" });
  const { url, init } = f.calls[0];
  assert.equal(url, "http://x/api/users/me/email-verification");
  assert.deepEqual(init.headers, { "Content-Type": "application/json", Accept: "application/json", Authorization: "Bearer L" });
  assert.equal(init.credentials, "omit");
  assert.equal(init.body, '{"site":"es"}');
});

test("postJsonWith sin cabeceras extra no cambia", async () => {
  const f = stub(204, "");
  await c.postJsonWith("http://x/api", c.EMAIL_VERIFICATION_PATH, { site: "es" }, f, c.interpretEmailVerification);
  assert.deepEqual(f.calls[0].init.headers, { "Content-Type": "application/json", Accept: "application/json" });
});

test("postJsonWith con 5xx no JSON o red caída → genérico", async () => {
  assert.deepEqual(await c.postJsonWith("http://x", c.LOGIN_PATH, {}, stub(502, "<html>"), c.interpretLogin), {
    kind: "generic",
  });
  const down = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.deepEqual(await c.postJsonWith("http://x", c.LOGIN_PATH, {}, down, c.interpretLogin), { kind: "generic" });
});

test("rutas congeladas", () => {
  assert.equal(c.LOGIN_PATH, "/login");
  assert.equal(c.EMAIL_VERIFICATION_PATH, "/users/me/email-verification");
  assert.equal(c.FORGOT_PASSWORD_PATH, "/forgot-password");
  assert.equal(c.LOGIN_TIMEOUT_MS, 10000);
});

test("buildForgotPasswordPayload envía email tal cual y site", () => {
  assert.deepEqual(c.buildForgotPasswordPayload(" A@b.c", "fl"), { email: " A@b.c", site: "fl" });
});

test("interpretForgotPassword", () => {
  assert.deepEqual(c.interpretForgotPassword(204, null), { kind: "sent" });
  assert.deepEqual(c.interpretForgotPassword(422, { errors: { email: ["x"] } }), { kind: "fields", errors: { email: ["x"] } });
  assert.deepEqual(c.interpretForgotPassword(422, {}), { kind: "generic" });
  assert.deepEqual(c.interpretForgotPassword(429, {}), { kind: "throttled" });
  assert.deepEqual(c.interpretForgotPassword(200, {}), { kind: "generic" });
  assert.deepEqual(c.interpretForgotPassword(500, null), { kind: "generic" });
  assert.deepEqual(c.interpretForgotPassword(404, {}), { kind: "generic" });
});

test("postJsonWith con timeoutMs aborta y da genérico", async () => {
  const f = hang();
  const started = Date.now();
  const out = await c.postJsonWith("http://x", c.LOGIN_PATH, {}, f, c.interpretLogin, undefined, 30);
  assert.deepEqual(out, { kind: "generic" });
  assert.ok(Date.now() - started < 1000);
  assert.ok(f.calls[0].init.signal instanceof AbortSignal);
});

test("postJsonWith con timeoutMs y respuesta rápida no aborta", async () => {
  const f = stub(204, "");
  const out = await c.postJsonWith("http://x", c.EMAIL_VERIFICATION_PATH, {}, f, c.interpretEmailVerification, undefined, 1000);
  assert.deepEqual(out, { kind: "sent" });
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal(f.calls[0].init.signal.aborted, false);
});

test("postJsonWith sin timeoutMs no pasa signal", async () => {
  const f = stub(204, "");
  await c.postJsonWith("http://x", c.EMAIL_VERIFICATION_PATH, {}, f, c.interpretEmailVerification);
  assert.equal(f.calls[0].init.signal, undefined);
});
