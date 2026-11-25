// Tests de los textos de consentimiento del paso 2 por país (node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as t from "../src/lib/signup/consent-texts.ts";

test("CONSENT_ES conserva el texto aprobado", () => {
  assert.deepEqual(t.CONSENT_ES, {
    title: "Privacidad y condiciones",
    paragraphs: [
      "AUTOINET INTERACTIVO, S.L. como responsable del tratamiento tratará tus datos con la finalidad de gestionar " +
        "tu inscripción para acceder al área privada de la web. Puedes acceder, rectificar y suprimir tus datos, así " +
        "como ejercer otros derechos consultando la información adicional y detallada sobre protección de datos en " +
        "nuestra Política de Privacidad.",
    ],
    acceptLabel:
      "He leído y acepto las condiciones contenidas en la política de privacidad sobre el tratamiento de mis datos " +
      "para gestionar la inscripción en el registro web AUTOINET INTERACTIVO, S.L.",
    promotionsLabel:
      "Doy mi consentimiento para recibir promociones y ofertas relacionadas con mi aprendizaje por parte de " +
      "AUTOINET INTERACTIVO, S.L. a través de mi correo electrónico.",
  });
});

const CL_LABEL = "He leído y acepto las condiciones contenidas en la política de privacidad.";
const FL_LABEL =
  "He leído y acepto las condiciones contenidas en la política de privacidad. Acepto recibir SMS con ofertas y " +
  "promociones de Todotest, DimeOnline Inc. y sus afiliados y entiendo que puedo revocar mi consentimiento en " +
  "cualquier momento.";

test("CONSENT_CL: solo la casilla con el texto aprobado (B2)", () => {
  assert.deepEqual(t.CONSENT_CL, { title: "Privacidad y condiciones", paragraphs: [], acceptLabel: CL_LABEL });
});

test("CONSENT_FL: solo la casilla con el texto aprobado (B2)", () => {
  assert.deepEqual(t.CONSENT_FL, { title: "Privacidad y condiciones", paragraphs: [], acceptLabel: FL_LABEL });
});

test("CL/FL sin casilla de promociones", () => {
  assert.equal(t.CONSENT_CL.promotionsLabel, undefined);
  assert.equal(t.CONSENT_FL.promotionsLabel, undefined);
});
