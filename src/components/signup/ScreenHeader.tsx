// Cabecera de pantalla: flecha atrás (enlace o botón) y título
import Link from "next/link";
import { ChevronLeftIcon } from "./icons";

type ScreenHeaderProps = {
  title: string;
  backHref?: string;
  onBack?: () => void;
  // Desactiva el botón atrás (p. ej. mientras hay un envío en curso)
  backDisabled?: boolean;
};

export default function ScreenHeader({ title, backHref, onBack, backDisabled = false }: ScreenHeaderProps) {
  const backClass =
    "-ml-1 rounded-full p-1 text-zinc-800 hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
  return (
    <header className="flex items-center gap-3 px-5 pt-6 pb-4">
      {backHref ? (
        <Link href={backHref} aria-label="Volver" className={backClass}>
          <ChevronLeftIcon />
        </Link>
      ) : onBack ? (
        <button type="button" onClick={onBack} disabled={backDisabled} aria-label="Volver" className={backClass}>
          <ChevronLeftIcon />
        </button>
      ) : null}
      <h1 className="text-lg font-semibold text-zinc-900">{title}</h1>
    </header>
  );
}
