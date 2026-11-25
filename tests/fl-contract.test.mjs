// Tests unitarios del contrato de registro de Estados Unidos (site fl) por email (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/lib/signup/fl-contract.ts";

test("FL_STEP1_FIELDS contiene email y tel", () => {
  assert.deepEqual([...c.FL_STEP1_FIELDS], ["email", "tel"]);
});

test("buildFlValidatePayload envía site fl y los campos vacíos", () => {
  assert.deepEqual(c.buildFlValidatePayload(c.EMPTY_FL_SIGNUP_DATA), { site: "fl", email: "", tel: "" });
});

test("buildFlRegisterPayload envía exactamente los 7 campos", () => {
  const payload = c.buildFlRegisterPayload({ ...c.EMPTY_FL_SIGNUP_DATA, tel: "+13055550123", legon: true });
  assert.deepEqual(payload, {
    site: "fl",
    email: "",
    tel: "+13055550123",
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
  assert.equal(c.buildFlValidatePayload({ ...c.EMPTY_FL_SIGNUP_DATA, tel: " 305 555 0123" }).tel, " 305 555 0123");
  assert.equal(c.buildFlRegisterPayload({ ...c.EMPTY_FL_SIGNUP_DATA, tel: " 305 555 0123" }).tel, " 305 555 0123");
});
