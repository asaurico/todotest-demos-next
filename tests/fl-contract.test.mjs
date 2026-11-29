// Tests unitarios del contrato de registro de Estados Unidos (site fl) por email (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/fl-contract.ts";
import { PERMISOS_FL } from "../src/lib/signup/permisos-fl.ts";

test("FL_STEP1_FIELDS contiene email y tel", () => {
  assert.deepEqual([...c.FL_STEP1_FIELDS], ["email", "tel"]);
});

test("fl-contract ya no exporta buildFlValidatePayload", () => {
  assert.equal("buildFlValidatePayload" in c, false);
});

test("buildFlRegisterPayload envía exactamente los 8 campos", () => {
  const payload = c.buildFlRegisterPayload({ ...c.EMPTY_FL_SIGNUP_DATA, tel: "+13055550123", permiso: "FLD", legon: true });
  assert.deepEqual(payload, {
    site: "fl",
    email: "",
    tel: "+13055550123",
    permiso: "FLD",
    platform: "web",
    password: "",
    password_confirmation: "",
    legon: true,
  });
});

test("buildFlRegisterPayload sin pubon, nombre ni cesion", () => {
  const payload = c.buildFlRegisterPayload(c.EMPTY_FL_SIGNUP_DATA);
  for (const k of ["pubon", "nombre", "cesion"]) assert.equal(k in payload, false);
});

test("tel se envía tal cual", () => {
  assert.equal(c.buildFlRegisterPayload({ ...c.EMPTY_FL_SIGNUP_DATA, tel: " 305 555 0123" }).tel, " 305 555 0123");
});

test("buildFlRegisterPayload envía permiso vacío si no se elige", () => {
  assert.equal(c.buildFlRegisterPayload(c.EMPTY_FL_SIGNUP_DATA).permiso, "");
});

test("PERMISOS_FL es la lista congelada", () => {
  assert.deepEqual(PERMISOS_FL, [{ code: "FLD", label: "Clase E" }]);
});

// --- Google (google-signin): payload de "Completa el registro" de Estados Unidos ---
test("EMPTY_FL_GOOGLE_COMPLETE vacío", () => {
  assert.deepEqual(c.EMPTY_FL_GOOGLE_COMPLETE, { tel: "", permiso: "", legon: false });
});

test("buildFlGoogleCompletePayload envía tel, permiso y legon", () => {
  assert.deepEqual(c.buildFlGoogleCompletePayload({ tel: "+1 305", permiso: "FLD", legon: true }, "R"), {
    registration_token: "R",
    site: "fl",
    platform: "web",
    tel: "+1 305",
    permiso: "FLD",
    legon: true,
  });
  assert.equal(c.buildFlGoogleCompletePayload({ tel: "", permiso: "", legon: false }, "R", "android").platform, "android");
});
