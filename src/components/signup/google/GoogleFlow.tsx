"use client";
// Flujo "Continuar con Google" de la pantalla "Acceso": estado en memoria (tokens incluidos) y llamadas a la API.
// Las pantallas cambian en el sitio, sin cambiar de ruta: ningún token llega a la URL ni al almacenamiento.
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { postGoogleComplete, postGoogleExchange, postGoogleLink, postLogout } from "@/lib/signup/api";
import {
  afterComplete,
  afterExchange,
  afterLink,
  initialGoogleFlow,
  restartGoogleFlow,
  type AccessNotice,
  type GoogleFlowState,
} from "@/lib/signup/google-flow";
import type { Country } from "../AccessScreen";
import GoogleCompleteScreen from "./GoogleCompleteScreen";
import GoogleLinkScreen from "./GoogleLinkScreen";
import SignedInView from "./SignedInView";

type GoogleFlowContextValue = {
  // Recibe el ID token de Google (credential de GIS)
  exchange: (credential: string) => void;
  pending: boolean;
  notice: AccessNotice | null;
};

const GoogleFlowContext = createContext<GoogleFlowContextValue | null>(null);

export function useGoogleFlow(): GoogleFlowContextValue {
  const value = useContext(GoogleFlowContext);
  if (!value) throw new Error("useGoogleFlow fuera de GoogleFlow");
  return value;
}

export default function GoogleFlow({ site, children }: { site: Country; children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<GoogleFlowState>(initialGoogleFlow);
  const [pending, setPending] = useState(false);
  // Bloqueo síncrono: un doble clic nunca envía dos peticiones
  const inFlight = useRef(false);

  async function guarded<T>(call: () => Promise<T>, apply: (outcome: T) => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      apply(await call());
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  const exchange = (credential: string) =>
    guarded(
      () => {
        setState(initialGoogleFlow);
        return postGoogleExchange(credential, site);
      },
      (outcome) => setState(afterExchange(outcome)),
    );

  const link = (password: string) => {
    if (state.view !== "link") return;
    const token = state.linkToken;
    return guarded(
      () => postGoogleLink(token, password),
      // Solo se aplica si la pantalla sigue siendo la del mismo token
      (outcome) => setState((cur) => (cur.view === "link" && cur.linkToken === token ? afterLink(cur, outcome) : cur)),
    );
  };

  const complete = (payload: Record<string, unknown>) => {
    if (state.view !== "complete") return;
    const token = state.registrationToken;
    return guarded(
      () => postGoogleComplete(payload),
      (outcome) =>
        setState((cur) =>
          cur.view === "complete" && cur.registrationToken === token ? afterComplete(cur, outcome) : cur,
        ),
    );
  };

  // Flecha atrás: descarta el token temporal y vuelve al acceso
  const back = () => {
    if (inFlight.current) return;
    setState(restartGoogleFlow());
  };

  // Cerrar sesión (enmienda A2): POST /logout con el token y, sea cual sea el resultado
  // (204, 401, 403, 5xx, red o tiempo agotado), borra la sesión de memoria y vuelve al inicio sin mostrar error
  const logout = () => {
    if (state.view !== "signedIn") return;
    const token = state.session.token;
    return guarded(
      () => postLogout(token),
      () => {
        setState(restartGoogleFlow());
        router.push("/");
      },
    );
  };

  if (state.view === "link") {
    return <GoogleLinkScreen state={state} pending={pending} onSubmit={link} onBack={back} />;
  }
  if (state.view === "complete") {
    return <GoogleCompleteScreen site={site} state={state} pending={pending} onSubmit={complete} onBack={back} />;
  }
  if (state.view === "signedIn") {
    return <SignedInView session={state.session} pending={pending} onLogout={logout} />;
  }
  return (
    <GoogleFlowContext.Provider value={{ exchange, pending, notice: state.notice }}>{children}</GoogleFlowContext.Provider>
  );
}

