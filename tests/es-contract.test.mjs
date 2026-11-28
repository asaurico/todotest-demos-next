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
