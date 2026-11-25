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
