"use client";
// Vinculación (resultado B): la cuenta de TodoTest ya existe con el email de Google; se pide su contraseña.
// Nunca se vincula solo por el email.
import { useState, type FormEvent } from "react";
import type { GoogleFlowState } from "@/lib/signup/google-flow";
import PasswordField from "../PasswordField";
import ScreenHeader from "../ScreenHeader";
import { GenericAlert, PrimaryButton } from "../ui";
import GoogleScreen from "./GoogleScreen";

type LinkState = Extract<GoogleFlowState, { view: "link" }>;

type GoogleLinkScreenProps = {
  state: LinkState;
  pending: boolean;
  onSubmit: (password: string) => void;
  onBack: () => void;
};

export default function GoogleLinkScreen({ state, pending, onSubmit, onBack }: GoogleLinkScreenProps) {
  const [password, setPassword] = useState("");
  const [showHelp, setShowHelp] = useState(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    onSubmit(password);
    // La contraseña no se conserva en memoria tras enviarla
    setPassword("");
  };

  const extraMessages = Object.entries(state.errors)
    .filter(([field]) => field !== "password")
    .flatMap(([, messages]) => messages);

  return (
    <GoogleScreen>
      <ScreenHeader title="Vincular cuenta" onBack={onBack} backDisabled={pending} />
      <div className="px-5">
        <GenericAlert show={state.generic} extraMessages={extraMessages} />
      </div>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col">
        <section className="mx-5 rounded-2xl bg-white p-5">
          <p className="mb-4 text-sm text-zinc-800">
            Ya existe una cuenta de TodoTest con <strong id="google-email">{state.email}</strong>. Introduce tu
            contraseña de TodoTest para vincular tu cuenta de Google.
          </p>
          <PasswordField
            id="password"
            label="Contraseña de TodoTest"
            value={password}
            messages={state.errors.password}
            autoComplete="current-password"
            onChange={setPassword}
          />
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            aria-expanded={showHelp}
            aria-controls="forgot-help"
            className="text-xs font-semibold text-zinc-700 underline"
          >
            He olvidado la contraseña
          </button>
          {showHelp && (
            <p id="forgot-help" className="mt-2 text-xs text-zinc-700">
              Para crear una nueva contraseña, usa «He olvidado mi contraseña» en la web de TodoTest y vuelve a continuar
              con Google.
            </p>
          )}
          <div className="mt-6">
            <PrimaryButton pending={pending}>Vincular y entrar</PrimaryButton>
          </div>
        </section>
      </form>
    </GoogleScreen>
  );
}
