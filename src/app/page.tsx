// Página principal del proyecto de demos: selección de país para el registro
import Link from "next/link";

const COUNTRIES = [
  { href: "/es", label: "España" },
  { href: "/cl", label: "Chile" },
  { href: "/fl", label: "Estados Unidos" },
] as const;

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6">
      <h1 className="text-6xl font-bold tracking-tight">TT DEMO</h1>
      <nav aria-label="Países" className="flex w-full max-w-xs flex-col gap-3" lang="es">
        {COUNTRIES.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded-full bg-zinc-700 px-6 py-3 text-center font-semibold text-white hover:bg-zinc-800"
          >
            {c.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
