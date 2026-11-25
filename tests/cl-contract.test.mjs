// Tests unitarios del contrato de registro de Chile por email (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/cl-contract.ts";
import { PERMISOS_CL } from "../src/lib/signup/permisos-cl.ts";

test("CL_STEP1_FIELDS contiene email y permiso", () => {
  assert.deepEqual([...c.CL_STEP1_FIELDS], ["email", "permiso"]);
});

test("buildClValidatePayload envía site cl y los campos vacíos", () => {
  assert.deepEqual(c.buildClValidatePayload(c.EMPTY_CL_SIGNUP_DATA), { site: "cl", email: "", permiso: "" });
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
