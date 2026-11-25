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
