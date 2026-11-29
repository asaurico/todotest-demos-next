// Transiciones de pantalla del flujo de inicio social (Google y Apple), comunes a todos los países.
// El nombre del fichero se mantiene por compatibilidad (google-signin); sin proveedor, todo es Google.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
// Los tokens temporales y la sesión viven solo en este estado en memoria.
import type {
  CompleteOutcome,
  ExchangeOutcome,
  FieldErrorMap,
  GoogleSession,
  LinkOutcome,
  SocialProvider,
} from "./contract";

// Aviso en la pantalla "Acceso" tras un intercambio fallido o un reinicio
export type AccessNotice = { kind: "restart" | "unverified" | "generic"; message: string };

export type GoogleFlowState =
  | { view: "access"; notice: AccessNotice | null }
  | { view: "link"; linkToken: string; email: string; errors: FieldErrorMap; generic: boolean }
  | {
      view: "complete";
      registrationToken: string;
      email: string;
      name: string | null;
      errors: FieldErrorMap;
      generic: boolean;
    }
  | { view: "signedIn"; session: GoogleSession };

type LinkState = Extract<GoogleFlowState, { view: "link" }>;
type CompleteState = Extract<GoogleFlowState, { view: "complete" }>;

// Textos congelados en M2; solo se usan si la respuesta no trae `message`
export const GOOGLE_FALLBACK_MESSAGES = {
  restart: "La solicitud ha caducado. Vuelve a continuar con Google",
  unverified: "La cuenta de Google no tiene un email verificado",
  wrongPassword: "Contraseña incorrecta",
  generic: "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.",
};

// Textos de Apple congelados en M2 (apple-signin)
export const SOCIAL_FALLBACK_MESSAGES: Record<SocialProvider, typeof GOOGLE_FALLBACK_MESSAGES> = {
  google: GOOGLE_FALLBACK_MESSAGES,
  apple: {
    restart: "La solicitud ha caducado. Vuelve a continuar con Apple",
    unverified: "La cuenta de Apple no tiene un email verificado",
    wrongPassword: "Contraseña incorrecta",
    generic: GOOGLE_FALLBACK_MESSAGES.generic,
  },
};

export const initialGoogleFlow: GoogleFlowState = { view: "access", notice: null };

// Vuelta al acceso sin aviso (flecha atrás, cerrar sesión): descarta tokens y datos
export function restartGoogleFlow(): GoogleFlowState {
  return { view: "access", notice: null };
}

function signedIn(session: GoogleSession): GoogleFlowState {
  return { view: "signedIn", session };
}

function restartWith(message: string | null, provider: SocialProvider): GoogleFlowState {
  return { view: "access", notice: { kind: "restart", message: message ?? SOCIAL_FALLBACK_MESSAGES[provider].restart } };
}

export function afterExchange(o: ExchangeOutcome, provider: SocialProvider = "google"): GoogleFlowState {
  const texts = SOCIAL_FALLBACK_MESSAGES[provider];
  switch (o.kind) {
    case "session":
      return signedIn(o.session);
    case "link":
      return { view: "link", linkToken: o.linkToken, email: o.email, errors: {}, generic: false };
    case "complete":
      return {
        view: "complete",
        registrationToken: o.registrationToken,
        email: o.email,
        name: o.name,
        errors: {},
        generic: false,
      };
    case "unverified":
      return {
        view: "access",
        notice: { kind: "unverified", message: o.message ?? texts.unverified },
      };
    default:
      return { view: "access", notice: { kind: "generic", message: texts.generic } };
  }
}

export function afterLink(s: LinkState, o: LinkOutcome, provider: SocialProvider = "google"): GoogleFlowState {
  switch (o.kind) {
    case "session":
      return signedIn(o.session);
    case "wrongPassword":
      return {
        ...s,
        errors: { password: [o.message ?? SOCIAL_FALLBACK_MESSAGES[provider].wrongPassword] },
        generic: false,
      };
    case "fields":
      return { ...s, errors: o.errors, generic: false };
    case "restart":
      return restartWith(o.message, provider);
    default:
      return { ...s, errors: {}, generic: true };
  }
}

export function afterComplete(s: CompleteState, o: CompleteOutcome, provider: SocialProvider = "google"): GoogleFlowState {
  switch (o.kind) {
    case "session":
      return signedIn(o.session);
    case "fields":
      return { ...s, errors: o.errors, generic: false };
    case "restart":
      return restartWith(o.message, provider);
    default:
      return { ...s, errors: {}, generic: true };
  }
}

// Alias genéricos (apple-signin): el estado no lleva proveedor; quien lo usa pasa `provider` a after*
export type SocialFlowState = GoogleFlowState;
export const initialSocialFlow: SocialFlowState = initialGoogleFlow;
export const restartSocialFlow = restartGoogleFlow;
