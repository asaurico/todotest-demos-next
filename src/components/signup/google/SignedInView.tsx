"use client";
// "Sesión iniciada": la sesión de TodoTest solo vive en memoria; cerrar sesión la descarta (sin llamar a /logout)
import type { GoogleSession } from "@/lib/signup/contract";
import ScreenHeader from "../ScreenHeader";
import GoogleScreen from "./GoogleScreen";

export default function SignedInView({ session, onLogout }: { session: GoogleSession; onLogout: () => void }) {
  return (
    <GoogleScreen>
      <ScreenHeader title="Sesión iniciada" />
      <div role="status" className="mx-5 rounded-2xl bg-white p-6 text-center">
        <p className="text-base font-semibold text-zinc-900">Has iniciado sesión. Usuario n.º {session.id}.</p>
        <button
          type="button"
          onClick={onLogout}
          className="mt-4 rounded-full bg-zinc-700 px-6 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Cerrar sesión
        </button>
      </div>
    </GoogleScreen>
  );
}
