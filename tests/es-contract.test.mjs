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

test("buildValidatePayload envía todos los campos del paso 1 aunque estén vacíos", () => {
  assert.deepEqual(c.buildValidatePayload(c.EMPTY_SIGNUP_DATA), {
    site: "es",
    nombre: "",
    email: "",
    fnace: "",
    cp: "",
    profesional: false,
  });
});

test("buildValidatePayload no envía permiso y sus claves son site + STEP1_FIELDS", () => {
  const payload = c.buildValidatePayload({ ...c.EMPTY_SIGNUP_DATA, permiso: "B" });
  assert.equal("permiso" in payload, false);
  assert.deepEqual(Object.keys(payload).sort(), ["site", ...c.STEP1_FIELDS].sort());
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
