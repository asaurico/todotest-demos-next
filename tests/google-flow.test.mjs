// Tests unitarios de las transiciones del flujo de Google (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as f from "../src/lib/signup/google-flow.ts";

const SESSION = { id: 9, token: "t" };
const LINK = { view: "link", linkToken: "L", email: "a@b.c", errors: {}, generic: false };
const COMPLETE = { view: "complete", registrationToken: "R", email: "a@b.c", name: null, errors: {}, generic: false };
const GOO_004 = "La solicitud ha caducado. Vuelve a continuar con Google";

test("textos de respaldo congelados en M2", () => {
  assert.deepEqual(f.GOOGLE_FALLBACK_MESSAGES, {
    restart: GOO_004,
    unverified: "La cuenta de Google no tiene un email verificado",
    wrongPassword: "Contraseña incorrecta",
    generic: "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.",
  });
});

test("initialGoogleFlow y restartGoogleFlow: acceso sin aviso", () => {
  assert.deepEqual(f.initialGoogleFlow, { view: "access", notice: null });
  assert.deepEqual(f.restartGoogleFlow(), f.initialGoogleFlow);
});

test("afterExchange: sesión, link y complete", () => {
  assert.deepEqual(f.afterExchange({ kind: "session", session: SESSION }), { view: "signedIn", session: SESSION });
  assert.deepEqual(f.afterExchange({ kind: "link", linkToken: "L", email: "a@b.c" }), LINK);
  assert.deepEqual(f.afterExchange({ kind: "complete", registrationToken: "R", email: "a@b.c", name: null }), COMPLETE);
  assert.equal(f.afterExchange({ kind: "complete", registrationToken: "R", email: "a@b.c", name: "Ana" }).name, "Ana");
});

test("afterExchange: unverified con y sin mensaje; genérico", () => {
  assert.deepEqual(f.afterExchange({ kind: "unverified", message: null }), {
    view: "access",
    notice: { kind: "unverified", message: f.GOOGLE_FALLBACK_MESSAGES.unverified },
  });
  assert.deepEqual(f.afterExchange({ kind: "unverified", message: "m" }), {
    view: "access",
    notice: { kind: "unverified", message: "m" },
  });
  assert.deepEqual(f.afterExchange({ kind: "generic" }), {
    view: "access",
    notice: { kind: "generic", message: f.GOOGLE_FALLBACK_MESSAGES.generic },
  });
});

test("afterLink: contraseña incorrecta se queda con el mismo token y error en password", () => {
  assert.deepEqual(f.afterLink(LINK, { kind: "wrongPassword", message: "Contraseña incorrecta" }), {
    ...LINK,
    errors: { password: ["Contraseña incorrecta"] },
  });
  assert.deepEqual(f.afterLink(LINK, { kind: "wrongPassword", message: null }).errors, {
    password: [f.GOOGLE_FALLBACK_MESSAGES.wrongPassword],
  });
});

test("afterLink: fields, genérico, restart y sesión", () => {
  assert.deepEqual(f.afterLink(LINK, { kind: "fields", errors: { link_token: ["x"] } }), {
    ...LINK,
    errors: { link_token: ["x"] },
  });
  assert.deepEqual(f.afterLink({ ...LINK, errors: { password: ["p"] } }, { kind: "generic" }), {
    ...LINK,
    errors: {},
    generic: true,
  });
  const restarted = f.afterLink(LINK, { kind: "restart", message: GOO_004 });
  assert.deepEqual(restarted, { view: "access", notice: { kind: "restart", message: GOO_004 } });
  assert.equal("linkToken" in restarted, false);
  assert.deepEqual(f.afterLink(LINK, { kind: "restart", message: null }).notice.message, GOO_004);
  assert.deepEqual(f.afterLink(LINK, { kind: "session", session: SESSION }), { view: "signedIn", session: SESSION });
});

test("afterComplete: fields mantiene el token, restart vuelve al acceso, sesión y genérico", () => {
  assert.deepEqual(f.afterComplete({ ...COMPLETE, generic: true }, { kind: "fields", errors: { cp: ["c"] } }), {
    ...COMPLETE,
    errors: { cp: ["c"] },
  });
  const restarted = f.afterComplete(COMPLETE, { kind: "restart", message: "Ya existe" });
  assert.deepEqual(restarted, { view: "access", notice: { kind: "restart", message: "Ya existe" } });
  assert.equal("registrationToken" in restarted, false);
  assert.deepEqual(f.afterComplete(COMPLETE, { kind: "session", session: SESSION }), {
    view: "signedIn",
    session: SESSION,
  });
  assert.deepEqual(f.afterComplete({ ...COMPLETE, errors: { cp: ["c"] } }, { kind: "generic" }), {
    ...COMPLETE,
    errors: {},
    generic: true,
  });
});

// --- Apple (apple-signin): textos de respaldo por proveedor; sin proveedor sigue siendo Google ---
const APL_004 = "La solicitud ha caducado. Vuelve a continuar con Apple";
const APL_002 = "La cuenta de Apple no tiene un email verificado";

test("SOCIAL_FALLBACK_MESSAGES: google es GOOGLE_FALLBACK_MESSAGES y apple tiene sus textos", () => {
  assert.equal(f.SOCIAL_FALLBACK_MESSAGES.google, f.GOOGLE_FALLBACK_MESSAGES);
  assert.deepEqual(f.SOCIAL_FALLBACK_MESSAGES.apple, {
    restart: APL_004,
    unverified: APL_002,
    wrongPassword: "Contraseña incorrecta",
    generic: "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.",
  });
});

test("afterExchange apple: avisos con textos de Apple y estados iguales a Google", () => {
  assert.equal(f.afterExchange({ kind: "unverified", message: null }, "apple").notice.message, APL_002);
  assert.equal(f.afterExchange({ kind: "generic" }, "apple").notice.message, f.GOOGLE_FALLBACK_MESSAGES.generic);
  assert.deepEqual(f.afterExchange({ kind: "session", session: SESSION }, "apple"), { view: "signedIn", session: SESSION });
  assert.deepEqual(f.afterExchange({ kind: "link", linkToken: "L", email: "a@b.c" }, "apple"), LINK);
  assert.deepEqual(
    f.afterExchange({ kind: "complete", registrationToken: "R", email: "a@b.c", name: null }, "apple"),
    COMPLETE,
  );
});

test("afterLink apple: restart y contraseña incorrecta con textos de Apple", () => {
  assert.equal(f.afterLink(LINK, { kind: "restart", message: null }, "apple").notice.message, APL_004);
  assert.deepEqual(f.afterLink(LINK, { kind: "wrongPassword", message: null }, "apple").errors, {
    password: ["Contraseña incorrecta"],
  });
});

test("afterComplete apple: restart con texto de Apple o el mensaje recibido", () => {
  assert.equal(f.afterComplete(COMPLETE, { kind: "restart", message: null }, "apple").notice.message, APL_004);
  assert.equal(f.afterComplete(COMPLETE, { kind: "restart", message: "m" }, "apple").notice.message, "m");
});

test("sin proveedor sigue siendo Google", () => {
  assert.equal(f.afterLink(LINK, { kind: "restart", message: null }).notice.message, GOO_004);
  assert.equal(f.afterComplete(COMPLETE, { kind: "restart", message: null }).notice.message, GOO_004);
});

test("alias initialSocialFlow y restartSocialFlow", () => {
  assert.deepEqual(f.initialSocialFlow, f.initialGoogleFlow);
  assert.deepEqual(f.restartSocialFlow(), f.restartGoogleFlow());
});
