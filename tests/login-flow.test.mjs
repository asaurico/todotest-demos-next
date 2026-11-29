// Tests unitarios del estado de la pantalla "Iniciar sesión", el reenvío real único y la recuperación (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as f from "../src/lib/signup/login-flow.ts";

const F0 = f.initialLoginState;
const GENERIC = "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.";
const THROTTLED = "Demasiados intentos. Espera un minuto antes de volver a intentarlo.";
const SENT = { kind: "sent" };

const unverified = (token) => ({ kind: "unverified", token, message: null });

test("textos y etiquetas congelados en M2", () => {
  assert.deepEqual(f.LOGIN_TEXTS, {
    wrongCredentials: "Credenciales incorrectas",
    throttled: THROTTLED,
    generic: GENERIC,
    unverified: "Tu email aún no está verificado. Revisa tu correo y pulsa el enlace de verificación.",
    resendSent: "Te hemos enviado un nuevo correo de verificación.",
    alreadyVerified: "Tu cuenta ya está activada. Inicia sesión de nuevo.",
    resendExpired: "Vuelve a iniciar sesión para reenviar el correo.",
    resendThrottled: "Espera un minuto antes de volver a intentarlo.",
  });
  assert.deepEqual(f.LOGIN_LABELS, {
    title: "Iniciar sesión",
    email: "Email",
    password: "Contraseña",
    forgot: "¿Olvidaste la contraseña?",
    submit: "Iniciar sesión",
    resend: "Reenviar correo",
    noAccount: "¿No tienes cuenta?",
    register: "Regístrate",
  });
});

test("LOGIN_TEXTS no incluye forgotHelp", () => {
  assert.equal("forgotHelp" in f.LOGIN_TEXTS, false);
});

test("initialLoginState", () => {
  assert.deepEqual(F0, { view: "form", errors: {}, notice: null, unverified: null, resent: [] });
});

test("normalizeLoginEmail", () => {
  assert.equal(f.normalizeLoginEmail(" Ana@Example.COM "), "ana@example.com");
});

test("afterLogin sesión", () => {
  assert.deepEqual(f.afterLogin(F0, "a@b.c", { kind: "session", session: { id: 9201, token: "t" } }), {
    view: "signedIn",
    session: { id: 9201, token: "t" },
  });
});

test("afterLogin 401 con y sin mensaje", () => {
  const a = f.afterLogin(F0, "a@b.c", { kind: "wrongCredentials", message: "X" });
  assert.deepEqual(a.notice, { kind: "error", message: "X" });
  const b = f.afterLogin(F0, "a@b.c", { kind: "wrongCredentials", message: null });
  assert.deepEqual(b.notice, { kind: "error", message: "Credenciales incorrectas" });
  for (const s of [a, b]) {
    assert.deepEqual(s.errors, {});
    assert.equal(s.unverified, null);
  }
});

test("afterLogin 403 guarda token y email normalizado", () => {
  const s = f.afterLogin(F0, " Ana@X.com", unverified("L1"));
  assert.deepEqual(s.unverified, { email: "ana@x.com", token: "L1", notice: null });
  assert.equal(s.notice, null);
});

test("afterLogin 422, 429 y genérico limpian el estado no verificado", () => {
  const S = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  const fields = f.afterLogin(S, "ana@x.com", { kind: "fields", errors: { email: ["m"] } });
  assert.deepEqual(fields.errors, { email: ["m"] });
  assert.equal(fields.notice, null);
  const thr = f.afterLogin(S, "ana@x.com", { kind: "throttled" });
  assert.deepEqual(thr.notice, { kind: "error", message: THROTTLED });
  const gen = f.afterLogin(S, "ana@x.com", { kind: "generic" });
  assert.deepEqual(gen.notice, { kind: "error", message: GENERIC });
  for (const s of [fields, thr, gen]) assert.equal(s.unverified, null);
});

test("RF3: un nuevo 403 del mismo email no reinicia el contador", () => {
  const S1 = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  const S2 = f.afterResend(S1, "ana@x.com", SENT);
  const S3 = f.afterLogin(S2, "ANA@x.com ", unverified("L2"));
  assert.equal(S3.unverified.token, "L2");
  assert.deepEqual(S3.resent, ["ana@x.com"]);
  assert.equal(f.resendDecision(S3), "simulate");
});

test("resendDecision", () => {
  assert.equal(f.resendDecision(F0), "none");
  const S1 = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  assert.equal(f.resendDecision(S1), "request");
  assert.equal(f.resendDecision(f.afterResend(S1, "ana@x.com", SENT)), "simulate");
});

test("RF2: otro email tiene su propio reenvío real", () => {
  const S = f.afterResend(f.afterLogin(F0, "ana@x.com", unverified("L1")), "ana@x.com", SENT);
  const changed = f.afterLoginEmailChange(S);
  assert.equal(f.resendDecision(f.afterLogin(changed, "bea@x.com", unverified("L2"))), "request");
  assert.equal(f.resendDecision(f.afterLogin(changed, " ANA@X.COM", unverified("L3"))), "simulate");
});

test("RF1: un reenvío fallido no consume el real", () => {
  const S = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  for (const kind of ["throttled", "generic", "expired", "alreadyVerified"]) {
    assert.deepEqual(f.afterResend(S, "ana@x.com", { kind }).resent, []);
  }
  for (const kind of ["throttled", "generic"]) {
    assert.equal(f.resendDecision(f.afterResend(S, "ana@x.com", { kind })), "request");
  }
});

test("afterResend avisos", () => {
  const S = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  assert.deepEqual(f.afterResend(S, "ana@x.com", SENT).unverified.notice, {
    kind: "info",
    message: "Te hemos enviado un nuevo correo de verificación.",
  });
  assert.deepEqual(f.afterResend(S, "ana@x.com", { kind: "throttled" }).unverified.notice, {
    kind: "error",
    message: "Espera un minuto antes de volver a intentarlo.",
  });
  assert.deepEqual(f.afterResend(S, "ana@x.com", { kind: "generic" }).unverified.notice, {
    kind: "error",
    message: GENERIC,
  });
  const already = f.afterResend(S, "ana@x.com", { kind: "alreadyVerified" });
  assert.equal(already.unverified, null);
  assert.deepEqual(already.notice, { kind: "info", message: "Tu cuenta ya está activada. Inicia sesión de nuevo." });
  const expired = f.afterResend(S, "ana@x.com", { kind: "expired" });
  assert.equal(expired.unverified, null);
  assert.deepEqual(expired.notice, { kind: "error", message: "Vuelve a iniciar sesión para reenviar el correo." });
});

test("afterResend de un email que ya no está en pantalla", () => {
  const s = f.afterLogin(F0, "bea@x.com", unverified("L1"));
  const a = f.afterResend(s, "ana@x.com", SENT);
  assert.deepEqual(a.resent, ["ana@x.com"]);
  assert.deepEqual(a.unverified, s.unverified);
  assert.deepEqual(f.afterResend(s, "ana@x.com", { kind: "throttled" }), s);
});

test("afterLoginEmailChange", () => {
  const S = {
    ...f.afterResend(f.afterLogin(F0, "ana@x.com", unverified("L1")), "ana@x.com", SENT),
    errors: { email: ["m"] },
    notice: { kind: "error", message: "n" },
  };
  const out = f.afterLoginEmailChange(S);
  assert.equal(out.unverified, null);
  assert.deepEqual(out.resent, ["ana@x.com"]);
  assert.deepEqual(out.errors, { email: ["m"] });
  assert.deepEqual(out.notice, { kind: "error", message: "n" });
});

test("el simulado es un sent sin petición", () => {
  const S = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  const once = f.afterResend(S, S.unverified.email, SENT);
  const twice = f.afterResend(once, once.unverified.email, SENT);
  assert.deepEqual(twice.resent, ["ana@x.com"]);
  assert.deepEqual(twice.unverified.notice, { kind: "info", message: "Te hemos enviado un nuevo correo de verificación." });
});

test("textos de recuperación congelados", () => {
  assert.deepEqual(f.FORGOT_TEXTS, {
    intro: "Escribe tu email y te enviaremos un enlace para crear una nueva contraseña.",
    sent: "Si existe una cuenta con este email, te hemos enviado un enlace para crear una nueva contraseña. Revisa tu correo.",
    throttled: THROTTLED,
    generic: GENERIC,
  });
  assert.deepEqual(f.FORGOT_LABELS, {
    title: "Recuperar contraseña",
    email: "Email",
    submit: "Enviar enlace",
    back: "Volver a iniciar sesión",
  });
  assert.deepEqual(f.initialForgotState, { errors: {}, notice: null });
});

test("afterForgot", () => {
  const G0 = f.initialForgotState;
  const sent = f.afterForgot(G0, SENT);
  assert.deepEqual(sent, { errors: {}, notice: { kind: "info", message: f.FORGOT_TEXTS.sent } });
  assert.deepEqual(f.afterForgot(sent, SENT), sent);
  assert.deepEqual(f.afterForgot(G0, { kind: "fields", errors: { email: ["m"] } }), { errors: { email: ["m"] }, notice: null });
  assert.deepEqual(f.afterForgot(G0, { kind: "fields", errors: { site: ["s"] } }), {
    errors: {},
    notice: { kind: "error", message: GENERIC },
  });
  assert.deepEqual(f.afterForgot(G0, { kind: "fields", errors: { email: ["m"], site: ["s"] } }), {
    errors: { email: ["m"] },
    notice: { kind: "error", message: GENERIC },
  });
  assert.deepEqual(f.afterForgot(G0, { kind: "throttled" }), { errors: {}, notice: { kind: "error", message: THROTTLED } });
  assert.deepEqual(f.afterForgot(G0, { kind: "generic" }), { errors: {}, notice: { kind: "error", message: GENERIC } });
});

test("afterForgotReturn", () => {
  const S = f.afterResend(f.afterLogin(F0, "ana@x.com", unverified("L1")), "ana@x.com", SENT);
  assert.deepEqual(f.afterForgotReturn(S, " ANA@x.com"), S);
  const other = f.afterForgotReturn(S, "bea@x.com");
  assert.equal(other.unverified, null);
  assert.deepEqual(other.resent, ["ana@x.com"]);
  assert.deepEqual(f.afterForgotReturn(F0, "x@y.z"), F0);
});

test("un reenvío con tiempo agotado no consume", () => {
  // El tiempo agotado llega como resultado genérico
  const S = f.afterLogin(F0, "ana@x.com", unverified("L1"));
  const out = f.afterResend(S, "ana@x.com", { kind: "generic" });
  assert.deepEqual(out.resent, []);
  assert.equal(f.resendDecision(out), "request");
});

test("afterLogin 429 y genérico borran los errores de campo anteriores", () => {
  // Tras un 422, un 429/5xx/red/tiempo agotado no debe dejar errores de valores ya corregidos
  const S = f.afterLogin(F0, "", { kind: "fields", errors: { email: ["El email es obligatorio"] } });
  assert.deepEqual(f.afterLogin(S, "a@b.c", { kind: "throttled" }).errors, {});
  assert.deepEqual(f.afterLogin(S, "a@b.c", { kind: "generic" }).errors, {});
});
