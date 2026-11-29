// Tests unitarios del contrato de registro de Chile por email (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/cl-contract.ts";
import { PERMISOS_CL } from "../src/lib/signup/permisos-cl.ts";

test("CL_STEP1_FIELDS contiene solo email", () => {
  assert.deepEqual([...c.CL_STEP1_FIELDS], ["email"]);
});

test("cl-contract ya no exporta buildClValidatePayload", () => {
  assert.equal("buildClValidatePayload" in c, false);
});

test("buildClRegisterPayload envía exactamente los 7 campos", () => {
  const payload = c.buildClRegisterPayload({ ...c.EMPTY_CL_SIGNUP_DATA, permiso: "CHB", legon: true });
  assert.deepEqual(payload, {
    site: "cl",
    email: "",
    permiso: "CHB",
    platform: "web",
    password: "",
    password_confirmation: "",
    legon: true,
  });
});

test("buildClRegisterPayload sin pubon, nombre ni cesion", () => {
  const payload = c.buildClRegisterPayload(c.EMPTY_CL_SIGNUP_DATA);
  for (const k of ["pubon", "nombre", "cesion"]) assert.equal(k in payload, false);
});

test("PERMISOS_CL es la lista congelada", () => {
  assert.deepEqual(PERMISOS_CL, [
    { code: "CHB", label: "Clase B" },
    { code: "CHC", label: "Clase C" },
  ]);
});

// --- Google (google-signin): payload de "Completa el registro" de Chile ---
test("EMPTY_CL_GOOGLE_COMPLETE vacío", () => {
  assert.deepEqual(c.EMPTY_CL_GOOGLE_COMPLETE, { permiso: "", legon: false });
});

test("buildClGoogleCompletePayload envía solo permiso y legon", () => {
  assert.deepEqual(c.buildClGoogleCompletePayload({ permiso: "CHB", legon: true }, "R"), {
    registration_token: "R",
    site: "cl",
    platform: "web",
    permiso: "CHB",
    legon: true,
  });
  assert.equal(c.buildClGoogleCompletePayload({ permiso: "", legon: false }, "R", "android").platform, "android");
});
