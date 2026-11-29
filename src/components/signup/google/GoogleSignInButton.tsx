"use client";
// Botón "Continuar con Google" (Google Identity Services, modo popup). Sin client ID configurado se muestra desactivado.
// Cerrar el selector de cuentas no dispara el callback: no pasa nada.
import Script from "next/script";
import { useEffect, useRef } from "react";
import { GoogleIcon } from "../icons";
import { useGoogleFlow } from "./GoogleFlow";

// Se incrusta en el build (acceso literal obligatorio)
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

// GIS se inicializa una sola vez por carga de página; el callback delega en el botón montado
let initialized = false;
let currentHandler: ((credential: string) => void) | null = null;

const outlined =
  "flex w-full items-center justify-center gap-2 rounded-full border border-zinc-800 bg-white px-4 py-2 text-sm text-zinc-900";

export default function GoogleSignInButton() {
  const { exchange, pending, notice } = useGoogleFlow();
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    currentHandler = exchange;
    return () => {
      currentHandler = null;
    };
  }, [exchange]);

  // Tras cargar el script y en cada montaje (p. ej. al volver de la vinculación)
  const renderGoogleButton = () => {
    const gis = window.google?.accounts.id;
    if (!gis || !holder.current || !CLIENT_ID) return;
    if (!initialized) {
      gis.initialize({
        client_id: CLIENT_ID,
        callback: (response) => currentHandler?.(response.credential),
        ux_mode: "popup",
        auto_select: false,
      });
      initialized = true;
    }
    gis.renderButton(holder.current, {
      type: "standard",
      theme: "outline",
      shape: "pill",
      size: "large",
      text: "continue_with",
      locale: "es",
      width: 240,
    });
  };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      {notice && (
        <div
          role="alert"
          className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <p>{notice.message}</p>
          {notice.kind === "unverified" && <p className="mt-1">Puedes registrarte o iniciar sesión con tu email.</p>}
        </div>
      )}
      {CLIENT_ID ? (
        <>
          <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={renderGoogleButton} />
          <div ref={holder} className="flex min-h-11 w-full justify-center" aria-busy={pending} />
          {pending && (
            <p role="status" className="text-xs text-zinc-700">
              Comprobando tu cuenta de Google…
            </p>
          )}
        </>
      ) : (
        <button type="button" disabled title="Google no está configurado" className={`${outlined} opacity-60`}>
          <GoogleIcon />
          Google
        </button>
      )}
    </div>
  );
}
