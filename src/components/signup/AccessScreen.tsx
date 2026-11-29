// Pantalla 1 "Acceso" (Server Component). Google es funcional (google-signin) y el e-mail abre
// "Iniciar sesión" (demos-email-login); Apple sigue siendo solo visual en la web.
// El contenido se pasa como children a GoogleFlow (cliente), que lo sustituye por la vinculación, el registro o la sesión.
import Link from "next/link";
import ScreenHeader from "./ScreenHeader";
import GoogleFlow from "./google/GoogleFlow";
import GoogleSignInButton from "./google/GoogleSignInButton";
import { AppleIcon, MailIcon } from "./icons";

export type Country = "es" | "cl" | "fl";

const outlined =
  "flex w-full items-center justify-center gap-2 rounded-full border border-zinc-800 bg-white px-4 py-2 text-sm text-zinc-900";

export default function AccessScreen({ country }: { country: Country }) {
  return (
    <GoogleFlow site={country}>
      <main lang="es" className="flex flex-1 justify-center bg-zinc-100">
        <div className="flex w-full max-w-sm flex-col bg-white sm:my-8 sm:rounded-2xl sm:shadow">
          <ScreenHeader title="Acceso" backHref="/" />
          <div className="flex flex-col items-center px-8 pt-8 pb-12">
            <div className="flex w-full flex-col gap-2 px-6">
              <button type="button" title="Próximamente" className={outlined}>
                <AppleIcon />
                Apple
              </button>
              <GoogleSignInButton />
            </div>
            <div className="my-4 flex w-full items-center gap-3 text-sm text-zinc-700" aria-hidden="true">
              <span className="h-px flex-1 bg-zinc-300" />o<span className="h-px flex-1 bg-zinc-300" />
            </div>
            <div className="w-full px-6">
              <Link href={`/${country}/iniciar-sesion`} className={outlined}>
                <MailIcon />
                Iniciar sesión con e-mail
              </Link>
            </div>
            <p className="mt-2 text-xs text-zinc-800">
              ¿No tienes cuenta?{" "}
              <Link href={`/${country}/registro`} className="font-bold hover:underline">
                Regístrate
              </Link>
            </p>
          </div>
        </div>
      </main>
    </GoogleFlow>
  );
}
