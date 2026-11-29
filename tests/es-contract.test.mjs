// Tests unitarios del contrato de registro ES por email (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/es-contract.ts";

test("STEP1_FIELDS contiene los campos del paso 1 (sin permiso)", () => {
  assert.deepEqual([...c.STEP1_FIELDS], ["nombre", "email", "fnace", "cp", "profesional"]);
});

test("EMPTY_SIGNUP_DATA sin permiso preseleccionado", () => {
  assert.equal(c.EMPTY_SIGNUP_DATA.permiso, "");
});

test("es-contract ya no exporta buildValidatePayload", () => {
  assert.equal("buildValidatePayload" in c, false);
});

test("buildRegisterPayload con datos vacíos envía todas las claves del registro", () => {
  assert.deepEqual(c.buildRegisterPayload(c.EMPTY_SIGNUP_DATA), {
    site: "es",
    platform: "web",
    nombre: "",
    email: "",
    fnace: "",
    cp: "",
    permiso: "",
    profesional: false,
    password: "",
    password_confirmation: "",
    legon: false,
    pubon: false,
  });
});

test("buildRegisterPayload incluye site, permiso, platform, contraseñas y opt-ins; sin cesion", () => {
  const payload = c.buildRegisterPayload({ ...c.EMPTY_SIGNUP_DATA, fnace: "2000-01-31", permiso: "B" });
  assert.deepEqual(payload, {
    site: "es",
    platform: "web",
    nombre: "",
    email: "",
    fnace: "2000-01-31",
    cp: "",
    permiso: "B",
    profesional: false,
    password: "",
    password_confirmation: "",
    legon: false,
    pubon: false,
  });
  assert.equal("cesion" in payload, false);
});

// --- Google (google-signin): payload de "Completa el registro" de España ---
const ES_G = { nombre: "Ana", fnace: "2000-01-02", cp: "28001", profesional: true, permiso: "B", legon: true, pubon: false };

test("EMPTY_ES_GOOGLE_COMPLETE vacío", () => {
  assert.deepEqual(c.EMPTY_ES_GOOGLE_COMPLETE, {
    nombre: "",
    fnace: "",
    cp: "",
    profesional: false,
    permiso: "",
    legon: false,
    pubon: false,
  });
});

test("buildEsGoogleCompletePayload sin nombre cuando Google lo dio", () => {
  assert.deepEqual(c.buildEsGoogleCompletePayload(ES_G, "R", false), {
    registration_token: "R",
    site: "es",
    platform: "web",
    fnace: "2000-01-02",
    cp: "28001",
    profesional: true,
    permiso: "B",
    legon: true,
    pubon: false,
  });
});

test("buildEsGoogleCompletePayload con nombre cuando se pide y plataforma opcional", () => {
  const p = c.buildEsGoogleCompletePayload(ES_G, "R", true, "android");
  assert.equal(p.nombre, "Ana");
  assert.equal(p.platform, "android");
  assert.equal("email" in p || "password" in p || "password_confirmation" in p, false);
});
