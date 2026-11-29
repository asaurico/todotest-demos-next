"use client";
// Pantalla "Iniciar sesión" por email (demos-email-login), común a es, cl y fl.
// La sesión, el token limitado del 403 y la contraseña viven solo en memoria (estado de React);
// "Sesión iniciada" y "Recuperar contraseña" se muestran en el sitio, sin cambiar de ruta.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { postEmailVerificationResend, postForgotPassword, postLogin, postLogout } from "@/lib/signup/api";
import {
  FORGOT_LABELS,
  FORGOT_TEXTS,
  LOGIN_LABELS,
  LOGIN_TEXTS,
  afterForgot,
  afterForgotReturn,
  afterLogin,
  afterLoginEmailChange,
  afterResend,
  initialForgotState,
  initialLoginState,
  resendDecision,
  type ForgotState,
  type LoginFormState,
  type LoginNotice,
  type LoginState,
} from "@/lib/signup/login-flow";
import type { Country } from "../AccessScreen";
import EmailField from "../EmailField";
import PasswordField from "../PasswordField";
import ScreenHeader from "../ScreenHeader";
import GoogleScreen from "../google/GoogleScreen";
import SignedInView from "../google/SignedInView";
import { PrimaryButton } from "../ui";

// Aviso: los errores se anuncian como alerta y la información como estado
function NoticeText({ notice }: { notice: LoginNotice | null }) {
  if (!notice) return null;
  const error = notice.kind === "error";
  return (
    <p
      role={error ? "alert" : "status"}
      className={`mb-3 rounded-xl px-4 py-3 text-sm ${error ? "border border-red-200 bg-red-50 text-red-800" : "bg-zinc-100 text-zinc-800"}`}
    >
      {notice.message}
    </p>
  );
}

// Errores 422 sin campo visible
function ExtraErrors({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" className="mb-3 list-disc rounded-xl border border-red-200 bg-red-50 px-8 py-3 text-sm text-red-800">
      {messages.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}

const textButton = "text-xs font-semibold text-zinc-700 underline disabled:opacity-60";

export default function EmailLoginScreen({ site }: { site: Country }) {
  const router = useRouter();
  const [state, setState] = useState<LoginState>(initialLoginState);
  const [forgot, setForgot] = useState<ForgotState>(initialForgotState);
  const [view, setView] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  // Bloqueo síncrono compartido: una sola petición a la vez en toda la pantalla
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

  // Aplica una transición solo si la pantalla sigue en el formulario
  const onForm = (next: (cur: LoginFormState) => LoginState) =>
    setState((cur) => (cur.view === "form" ? next(cur) : cur));

  const submitLogin = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (inFlight.current) return;
    const submitted = email;
    const secret = password;
    // La contraseña no se conserva en memoria tras enviarla
    setPassword("");
    void guarded(
      () => postLogin(submitted, secret),
      (outcome) => onForm((cur) => afterLogin(cur, submitted, outcome)),
    );
  };

  const changeEmail = (value: string) => {
    setEmail(value);
    // En el formulario, editar el email descarta el token limitado; la recuperación no lo toca
    if (view === "login" && state.view === "form" && state.unverified) onForm(afterLoginEmailChange);
  };

  const resend = () => {
    if (state.view !== "form" || !state.unverified || inFlight.current) return;
    const { email: target, token } = state.unverified;
    const decision = resendDecision(state);
    if (decision === "simulate") {
      // Ya hubo un 204 para este email: se muestra el mismo éxito sin enviar nada
      onForm((cur) => afterResend(cur, target, { kind: "sent" }));
      return;
    }
    if (decision === "request") {
      void guarded(
        () => postEmailVerificationResend(token, site),
        (outcome) => onForm((cur) => afterResend(cur, target, outcome)),
      );
    }
  };

  const openForgot = () => {
    if (inFlight.current) return;
    setForgot(initialForgotState);
    setView("forgot");
  };

  const backToLogin = () => {
    if (inFlight.current) return;
    setView("login");
    onForm((cur) => afterForgotReturn(cur, email));
  };

  const submitForgot = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const target = email;
    void guarded(
      () => postForgotPassword(target, site),
      (outcome) => setForgot((cur) => afterForgot(cur, outcome)),
    );
  };

  // Cerrar sesión: un POST /logout y, sea cual sea el resultado, se borra la sesión y se vuelve al inicio
  const logout = () => {
    if (state.view !== "signedIn") return;
    const token = state.session.token;
    void guarded(
      () => postLogout(token),
      () => {
        setState(initialLoginState);
        router.push("/");
      },
    );
  };

  if (state.view === "signedIn") {
    return <SignedInView session={state.session} pending={pending} onLogout={logout} />;
  }

  if (view === "forgot") {
    return (
      <GoogleScreen>
        <ScreenHeader title={FORGOT_LABELS.title} onBack={backToLogin} backDisabled={pending} />
        <form noValidate onSubmit={submitForgot} className="flex flex-col">
          <section className="mx-5 rounded-2xl bg-white p-5">
            <p className="mb-4 text-sm text-zinc-800">{FORGOT_TEXTS.intro}</p>
            <fieldset disabled={pending}>
              <EmailField label={FORGOT_LABELS.email} value={email} messages={forgot.errors.email} onChange={changeEmail} />
            </fieldset>
            <NoticeText notice={forgot.notice} />
            <div className="mt-4">
              <PrimaryButton pending={pending}>{FORGOT_LABELS.submit}</PrimaryButton>
            </div>
            <div className="mt-4 text-center">
              <button type="button" onClick={backToLogin} disabled={pending} className={textButton}>
                {FORGOT_LABELS.back}
              </button>
            </div>
          </section>
        </form>
      </GoogleScreen>
    );
  }

  const extraMessages = Object.entries(state.errors)
    .filter(([field]) => field !== "email" && field !== "password")
    .flatMap(([, messages]) => messages);

  return (
    <GoogleScreen>
      <ScreenHeader title={LOGIN_LABELS.title} onBack={() => router.push(`/${site}`)} backDisabled={pending} />
      <form noValidate onSubmit={submitLogin} className="flex flex-col">
        <section className="mx-5 rounded-2xl bg-white p-5">
          <fieldset disabled={pending}>
            <EmailField label={LOGIN_LABELS.email} value={email} messages={state.errors.email} onChange={changeEmail} />
            <PasswordField
              id="password"
              label={LOGIN_LABELS.password}
              value={password}
              messages={state.errors.password}
              autoComplete="current-password"
              onChange={setPassword}
            />
          </fieldset>
          <button type="button" onClick={openForgot} disabled={pending} className={textButton}>
            {LOGIN_LABELS.forgot}
          </button>
          <div className="mt-4">
            <NoticeText notice={state.notice} />
            <ExtraErrors messages={extraMessages} />
            {state.unverified && (
              <div data-testid="login-unverified" className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p className="mb-2">{LOGIN_TEXTS.unverified}</p>
                <NoticeText notice={state.unverified.notice} />
                <button
                  type="button"
                  onClick={resend}
                  disabled={pending}
                  className="rounded-full border border-amber-800 px-4 py-1.5 text-xs font-semibold disabled:cursor-wait disabled:opacity-60"
                >
                  {LOGIN_LABELS.resend}
                </button>
              </div>
            )}
          </div>
          <div className="mt-2">
            <PrimaryButton pending={pending}>{LOGIN_LABELS.submit}</PrimaryButton>
          </div>
        </section>
      </form>
      <p className="mt-4 text-center text-xs text-zinc-800">
        {LOGIN_LABELS.noAccount}{" "}
        <Link href={`/${site}/registro`} className="font-bold hover:underline">
          {LOGIN_LABELS.register}
        </Link>
      </p>
    </GoogleScreen>
  );
}
