// Tests unitarios del núcleo de contrato compartido entre países (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/contract.ts";

// Conjuntos de campos del paso 1 por país
const ES_FIELDS = ["nombre", "email", "fnace", "cp", "profesional"];
const CL_FIELDS = ["email"];
const FL_FIELDS = ["email", "tel"];

test("interpretResponse: 201 es ok (sin token) y 204 ya no", () => {
  assert.deepEqual(c.interpretResponse(201, { token: "t" }), { kind: "ok" });
  assert.deepEqual(c.interpretResponse(204, null), { kind: "generic" });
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
  assert.equal(c.stepForErrors({ email: ["x"], password: ["y"] }, ES_FIELDS), 1);
  assert.equal(c.stepForErrors({ cp: ["x"] }, ES_FIELDS), 1);
});

test("stepForErrors: errores sin campo del paso 1 se quedan en el paso 2", () => {
  assert.equal(c.stepForErrors({ password: ["y"] }, ES_FIELDS), 2);
  assert.equal(c.stepForErrors({ legon: ["y"] }, ES_FIELDS), 2);
  assert.equal(c.stepForErrors({ site: ["y"] }, ES_FIELDS), 2);
});

test("stepForErrors: email (Chile) y tel (EE. UU.) vuelven al paso 1", () => {
  assert.equal(c.stepForErrors({ email: ["x"], password: ["y"] }, CL_FIELDS), 1);
  assert.equal(c.stepForErrors({ tel: ["x"] }, FL_FIELDS), 1);
});

test("stepForErrors: permiso es del paso 2 en todos los países", () => {
  for (const fields of [ES_FIELDS, CL_FIELDS, FL_FIELDS]) {
    assert.equal(c.stepForErrors({ permiso: ["x"] }, fields), 2);
  }
});

test("stepForErrors: email + permiso vuelve al paso 1", () => {
  assert.equal(c.stepForErrors({ email: ["e"], permiso: ["p"] }, CL_FIELDS), 1);
});

test("stepForErrors: sin campos del paso 1 de EE. UU. se queda en el paso 2", () => {
  assert.equal(c.stepForErrors({ password: ["y"], legon: ["z"] }, FL_FIELDS), 2);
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
  const stub = recordingFetch(new Response(null, { status: 201 }));
  const payload = { site: "es", nombre: "" };
  const out = await c.postJson("http://h/api/v1/", "/register/email", payload, stub.fn);
  assert.deepEqual(out, { kind: "ok" });
  assert.equal(stub.calls.length, 1);
  const { url, init } = stub.calls[0];
  assert.equal(url, "http://h/api/v1/register/email");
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
    const stub = recordingFetch(new Response(null, { status: 201 }));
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
  assert.deepEqual(c.step2ErrorsOf(errors, ES_FIELDS), { password: ["p"], legon: ["l"], site: ["s"] });
});

test("step2ErrorsOf devuelve {} si todos los errores son del paso 1", () => {
  assert.deepEqual(c.step2ErrorsOf({ email: ["e"], cp: ["c"] }, ES_FIELDS), {});
});

test("step2ErrorsOf aplaza los errores del paso 2 de EE. UU.", () => {
  assert.deepEqual(c.step2ErrorsOf({ tel: ["t"], password: ["p"] }, FL_FIELDS), { password: ["p"] });
});

test("step2ErrorsOf aplaza permiso", () => {
  const errors = { email: ["e"], permiso: ["p"], password: ["w"] };
  assert.deepEqual(c.step2ErrorsOf(errors, ES_FIELDS), { permiso: ["p"], password: ["w"] });
});

// --- Google (google-signin): intérpretes y payloads del contrato congelado en M2 ---
const GOO_004 = "La solicitud ha caducado. Vuelve a continuar con Google";

test("interpretExchange: 200 con id y token es sesión", () => {
  assert.deepEqual(c.interpretExchange(200, { id: 7, token: "t" }), { kind: "session", session: { id: 7, token: "t" } });
  assert.deepEqual(c.interpretExchange(200, { id: "7", token: "t" }), { kind: "generic" });
  assert.deepEqual(c.interpretExchange(200, { id: 7, token: "" }), { kind: "generic" });
});

test("interpretExchange: 202 link y complete", () => {
  assert.deepEqual(c.interpretExchange(202, { next: "link", link_token: "L", expires_at: "x", email: "a@b.c" }), {
    kind: "link",
    linkToken: "L",
    email: "a@b.c",
  });
  assert.deepEqual(
    c.interpretExchange(202, { next: "complete", registration_token: "R", expires_at: "x", email: "a@b.c", name: null }),
    { kind: "complete", registrationToken: "R", email: "a@b.c", name: null },
  );
  assert.deepEqual(
    c.interpretExchange(202, { next: "complete", registration_token: "R", email: "a@b.c", name: "" }),
    { kind: "complete", registrationToken: "R", email: "a@b.c", name: null },
  );
  assert.deepEqual(
    c.interpretExchange(202, { next: "complete", registration_token: "R", email: "a@b.c", name: "Ana" }),
    { kind: "complete", registrationToken: "R", email: "a@b.c", name: "Ana" },
  );
  assert.deepEqual(c.interpretExchange(202, { next: "other" }), { kind: "generic" });
  assert.deepEqual(c.interpretExchange(202, { next: "link", email: "a@b.c" }), { kind: "generic" });
});

test("interpretExchange: 403 unverified con mensaje; 401/422/429/500 genéricos", () => {
  const msg = "La cuenta de Google no tiene un email verificado";
  assert.deepEqual(c.interpretExchange(403, { code: "GOO-002", message: msg }), { kind: "unverified", message: msg });
  assert.deepEqual(c.interpretExchange(403, null), { kind: "unverified", message: null });
  for (const status of [401, 422, 429, 500]) {
    assert.deepEqual(c.interpretExchange(status, { message: "m", errors: { site: ["s"] } }), { kind: "generic" });
  }
});

test("interpretLink: 401 wrongPassword, 409 y 410 restart con message, 422 fields, 200 session", () => {
  assert.deepEqual(c.interpretLink(401, { code: "GOO-003", message: "Contraseña incorrecta" }), {
    kind: "wrongPassword",
    message: "Contraseña incorrecta",
  });
  assert.deepEqual(c.interpretLink(410, { code: "GOO-004", message: GOO_004 }), { kind: "restart", message: GOO_004 });
  assert.deepEqual(c.interpretLink(409, { code: "GOO-005", message: "x" }), { kind: "restart", message: "x" });
  assert.deepEqual(c.interpretLink(410, null), { kind: "restart", message: null });
  assert.deepEqual(c.interpretLink(422, { message: "m", errors: { password: "p" } }), {
    kind: "fields",
    errors: { password: ["p"] },
  });
  assert.deepEqual(c.interpretLink(200, { id: 2, token: "t" }), { kind: "session", session: { id: 2, token: "t" } });
  assert.deepEqual(c.interpretLink(201, { id: 2, token: "t" }), { kind: "generic" });
  assert.deepEqual(c.interpretLink(500, { code: "GOO-500", message: "Error interno" }), { kind: "generic" });
});

test("interpretComplete: 201 session, 200 genérico, 410/409 restart, 422 fields, 422 malformado genérico", () => {
  assert.deepEqual(c.interpretComplete(201, { id: 3, token: "t" }), { kind: "session", session: { id: 3, token: "t" } });
  assert.deepEqual(c.interpretComplete(200, { id: 3, token: "t" }), { kind: "generic" });
  assert.deepEqual(c.interpretComplete(410, { code: "GOO-004", message: GOO_004 }), { kind: "restart", message: GOO_004 });
  assert.deepEqual(c.interpretComplete(409, { code: "GOO-006", message: "" }), { kind: "restart", message: null });
  assert.deepEqual(c.interpretComplete(422, { message: "m", errors: { cp: ["c"] } }), {
    kind: "fields",
    errors: { cp: ["c"] },
  });
  assert.deepEqual(c.interpretComplete(422, { message: "m" }), { kind: "generic" });
  assert.deepEqual(c.interpretComplete(429, { message: "Too Many Attempts." }), { kind: "generic" });
});

test("buildGoogleExchangePayload: id_token, site y platform web por defecto", () => {
  assert.equal(c.GOOGLE_PLATFORM_WEB, "web");
  assert.deepEqual(c.buildGoogleExchangePayload("T", "cl"), { id_token: "T", site: "cl", platform: "web" });
  assert.deepEqual(c.buildGoogleExchangePayload("T", "es", "android"), { id_token: "T", site: "es", platform: "android" });
});

test("buildGoogleLinkPayload: link_token y password", () => {
  assert.deepEqual(c.buildGoogleLinkPayload("L", "p"), { link_token: "L", password: "p" });
});

test("postJsonWith usa el intérprete y es genérico sin baseUrl o con error de red", async () => {
  const stub = recordingFetch(() => new Response(JSON.stringify({ id: 1, token: "t" }), { status: 200 }));
  const out = await c.postJsonWith("http://h/api/v1/", "/register/google", { a: 1 }, stub.fn, c.interpretExchange);
  assert.deepEqual(out, { kind: "session", session: { id: 1, token: "t" } });
  const { url, init } = stub.calls[0];
  assert.equal(url, "http://h/api/v1/register/google");
  assert.equal(init.method, "POST");
  assert.equal(init.credentials, "omit");
  assert.deepEqual(JSON.parse(init.body), { a: 1 });
  const none = recordingFetch(new Response(null, { status: 200 }));
  assert.deepEqual(await c.postJsonWith(undefined, "/x", {}, none.fn, c.interpretExchange), { kind: "generic" });
  assert.equal(none.calls.length, 0);
  const boom = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.deepEqual(await c.postJsonWith("http://h", "/x", {}, boom, c.interpretLink), { kind: "generic" });
});

// --- Cerrar sesión (google-signin, enmienda A2): POST /logout con Bearer; nunca lanza ---
test("postLogout envía POST /logout con Bearer y Accept, sin cuerpo ni credenciales", async () => {
  const stub = recordingFetch(new Response(null, { status: 204 }));
  assert.equal(await c.postLogout("http://h/api/v1/", "tok", stub.fn), "ok");
  assert.equal(stub.calls.length, 1);
  const { url, init } = stub.calls[0];
  assert.equal(url, "http://h/api/v1/logout");
  assert.equal(init.method, "POST");
  assert.equal(init.credentials, "omit");
  assert.deepEqual(init.headers, { Authorization: "Bearer tok", Accept: "application/json" });
  assert.equal(init.body, undefined);
});

test("postLogout: 401, 403 y 500 son failed", async () => {
  for (const status of [401, 403, 500]) {
    const stub = recordingFetch(() => new Response(JSON.stringify({ message: "Unauthenticated." }), { status }));
    assert.equal(await c.postLogout("http://h", "tok", stub.fn), "failed");
  }
});

test("postLogout: error de red y sin baseUrl son failed (sin llamar a fetch sin baseUrl)", async () => {
  const boom = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.equal(await c.postLogout("http://h", "tok", boom), "failed");
  const stub = recordingFetch(new Response(null, { status: 204 }));
  assert.equal(await c.postLogout(undefined, "tok", stub.fn), "failed");
  assert.equal(stub.calls.length, 0);
});

test("postLogout: tiempo de espera agotado es failed (aborta la petición)", async () => {
  let aborted = false;
  const hang = (url, init) =>
    new Promise((_, reject) => {
      init.signal.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("Aborted", "AbortError"));
      });
    });
  assert.equal(await c.postLogout("http://h", "tok", hang, 20), "failed");
  assert.equal(aborted, true);
});

// --- Apple (apple-signin): proveedor, rutas y payload del intercambio ---
test("SOCIAL_PATHS por proveedor", () => {
  assert.deepEqual(c.SOCIAL_PATHS, {
    google: { exchange: "/register/google", link: "/register/google/link", complete: "/register/google/complete" },
    apple: { exchange: "/register/apple", link: "/register/apple/link", complete: "/register/apple/complete" },
  });
});

test("buildAppleExchangePayload sin nombre", () => {
  const base = { id_token: "T", nonce: "N", site: "cl", platform: "web" };
  assert.deepEqual(c.buildAppleExchangePayload("T", "N", "cl"), base);
  assert.deepEqual(c.buildAppleExchangePayload("T", "N", "cl", null), base);
  assert.deepEqual(c.buildAppleExchangePayload("T", "N", "cl", "   "), base);
  assert.deepEqual(c.buildAppleExchangePayload("T", "N", "cl", undefined), base);
});

test("buildAppleExchangePayload con nombre y plataforma", () => {
  assert.deepEqual(c.buildAppleExchangePayload("T", "N", "es", "  Ana Pérez ", "android"), {
    id_token: "T",
    nonce: "N",
    site: "es",
    platform: "android",
    name: "Ana Pérez",
  });
});

test("appleDisplayName compone nombre y apellidos", () => {
  assert.equal(c.appleDisplayName("Ana", "Pérez"), "Ana Pérez");
  assert.equal(c.appleDisplayName(" Ana ", null), "Ana");
  assert.equal(c.appleDisplayName(undefined, "Pérez"), "Pérez");
  assert.equal(c.appleDisplayName("", ""), null);
  assert.equal(c.appleDisplayName(null, null), null);
  assert.equal(c.appleDisplayName(), null);
});
