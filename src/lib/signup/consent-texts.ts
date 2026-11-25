// Textos de la tarjeta "Privacidad y condiciones" del paso 2 por país.
// Módulo puro y sin imports: se testea con `node --test`.

export type ConsentTexts = {
  title: string;
  // Párrafos informativos; vacío si el país solo muestra la casilla
  paragraphs: string[];
  // Etiqueta de la casilla de aceptación (legon)
  acceptLabel: string;
  // Etiqueta de la casilla de promociones (pubon); sin ella no se muestra la casilla
  promotionsLabel?: string;
};

// España: texto aprobado en multi-country-signup (sin cambios)
export const CONSENT_ES: ConsentTexts = {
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
};

// Chile: solo la casilla de aceptación (spec §13 B2; el backend registra el documento legal 9)
export const CONSENT_CL: ConsentTexts = {
  title: "Privacidad y condiciones",
  paragraphs: [],
  acceptLabel: "He leído y acepto las condiciones contenidas en la política de privacidad.",
};

// Estados Unidos (Florida): solo la casilla de aceptación (spec §13 B2; documento legal 10)
export const CONSENT_FL: ConsentTexts = {
  title: "Privacidad y condiciones",
  paragraphs: [],
  acceptLabel:
    "He leído y acepto las condiciones contenidas en la política de privacidad. Acepto recibir SMS con ofertas y " +
    "promociones de Todotest, DimeOnline Inc. y sus afiliados y entiendo que puedo revocar mi consentimiento en " +
    "cualquier momento.",
};
