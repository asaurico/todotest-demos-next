// Tests unitarios del contrato de registro ES por email (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/es-contract.ts";

test("STEP1_FIELDS contiene los campos del paso 1", () => {
  assert.deepEqual([...c.STEP1_FIELDS], ["nombre", "email", "fnace", "cp", "permiso", "profesional"]);
});

test("buildValidatePayload envía todos los campos aunque estén vacíos", () => {
  assert.deepEqual(c.buildValidatePayload(c.EMPTY_SIGNUP_DATA), {
    site: "es",
    nombre: "",
    email: "",
    fnace: "",
    cp: "",
    permiso: "",
    profesional: false,
  });
});

test("buildRegisterPayload incluye site, platform, contraseñas y opt-ins; sin cesion", () => {
  const payload = c.buildRegisterPayload({ ...c.EMPTY_SIGNUP_DATA, fnace: "2000-01-31" });
  assert.deepEqual(payload, {
    site: "es",
    platform: "web",
    nombre: "",
    email: "",
    fnace: "2000-01-31",
    cp: "",
    permiso: "",
    profesional: false,
    password: "",
    password_confirmation: "",
    legon: false,
    pubon: false,
  });
  assert.equal("cesion" in payload, false);
});

test("interpretResponse: 204 y 201 son ok (sin token)", () => {
  assert.deepEqual(c.interpretResponse(204, null), { kind: "ok" });
  assert.deepEqual(c.interpretResponse(201, { token: "t" }), { kind: "ok" });
});

test("interpretResponse: 422 con errors devuelve los errores por campo", () => {
  assert.deepEqual(c.interpretResponse(422, { message: "m", errors: { email: ["x"] } }), {
    kind: "fields",
    errors: { email: ["x"] },
  });
});

test("interpretResponse: 422 normaliza un string a array", () => {
  assert.deepEqual(c.interpretResponse(422, { message: "m", errors: { cp: "c" } }), {
    kind: "fields",
    errors: { cp: ["c"] },
  });
});

test("interpretResponse: 422 malformado es genérico", () => {
  assert.deepEqual(c.interpretResponse(422, { message: "m" }), { kind: "generic" });
  assert.deepEqual(c.interpretResponse(422, { errors: "nope" }), { kind: "generic" });
  assert.deepEqual(c.interpretResponse(422, null), { kind: "generic" });
});

test("interpretResponse: 429, 500 y 404 son genéricos", () => {
  assert.deepEqual(c.interpretResponse(429, { message: "Too Many Attempts." }), { kind: "generic" });
  assert.deepEqual(c.interpretResponse(500, { code: "REG-001", message: "Error interno" }), { kind: "generic" });
  assert.deepEqual(c.interpretResponse(404, null), { kind: "generic" });
});

test("stepForErrors: cualquier campo del paso 1 lleva al paso 1", () => {
  assert.equal(c.stepForErrors({ email: ["x"], password: ["y"] }), 1);
  assert.equal(c.stepForErrors({ permiso: ["x"] }), 1);
});

test("stepForErrors: errores sin campo del paso 1 se quedan en el paso 2", () => {
  assert.equal(c.stepForErrors({ password: ["y"] }), 2);
  assert.equal(c.stepForErrors({ legon: ["y"] }), 2);
  assert.equal(c.stepForErrors({ site: ["y"] }), 2);
});

// Stub de fetch que registra la llamada
function recordingFetch(response) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return typeof response === "function" ? response() : response;
  };
  return { fn, calls };
}

test("postJson construye la petición correctamente (barra final tolerada)", async () => {
  const stub = recordingFetch(new Response(null, { status: 204 }));
  const payload = { site: "es", nombre: "" };
  const out = await c.postJson("http://h/api/v1/", "/register/email/validate", payload, stub.fn);
  assert.deepEqual(out, { kind: "ok" });
  assert.equal(stub.calls.length, 1);
  const { url, init } = stub.calls[0];
  assert.equal(url, "http://h/api/v1/register/email/validate");
  assert.equal(init.method, "POST");
  assert.equal(init.credentials, "omit");
  assert.equal(init.headers["Content-Type"], "application/json");
  assert.equal(init.headers["Accept"], "application/json");
  assert.deepEqual(JSON.parse(init.body), payload);
});

test("postJson: error de red es genérico", async () => {
  const fn = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.deepEqual(await c.postJson("http://h/api/v1", "/register/email", {}, fn), { kind: "generic" });
});

test("postJson: sin baseUrl es genérico y no llama a fetch", async () => {
  for (const base of [undefined, ""]) {
    const stub = recordingFetch(new Response(null, { status: 204 }));
    assert.deepEqual(await c.postJson(base, "/register/email", {}, stub.fn), { kind: "generic" });
    assert.equal(stub.calls.length, 0);
  }
});

test("postJson: 422 JSON devuelve errores por campo", async () => {
  const stub = recordingFetch(
    () => new Response(JSON.stringify({ message: "m", errors: { cp: ["c"] } }), { status: 422 }),
  );
  assert.deepEqual(await c.postJson("http://h", "/x", {}, stub.fn), { kind: "fields", errors: { cp: ["c"] } });
});

test("postJson: 500 con cuerpo no JSON es genérico", async () => {
  const stub = recordingFetch(() => new Response("<html>boom</html>", { status: 500 }));
  assert.deepEqual(await c.postJson("http://h", "/x", {}, stub.fn), { kind: "generic" });
});

test("step2ErrorsOf conserva solo los errores que no son del paso 1", () => {
  const errors = { email: ["e"], password: ["p"], legon: ["l"], site: ["s"] };
  assert.deepEqual(c.step2ErrorsOf(errors), { password: ["p"], legon: ["l"], site: ["s"] });
});

test("step2ErrorsOf devuelve {} si todos los errores son del paso 1", () => {
  assert.deepEqual(c.step2ErrorsOf({ email: ["e"], cp: ["c"] }), {});
});
