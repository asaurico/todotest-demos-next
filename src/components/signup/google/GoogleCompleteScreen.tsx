"use client";
// "Completa el registro" (resultado C): una sola pantalla con los campos del registro por email del país,
// sin email (viene de Google) ni contraseñas. El nombre solo se pide en España si Google no lo dio.
import { useState, type FormEvent } from "react";
import { buildClGoogleCompletePayload } from "@/lib/signup/cl-contract";
import { CONSENT_CL, CONSENT_ES, CONSENT_FL } from "@/lib/signup/consent-texts";
import { EMPTY_ES_GOOGLE_COMPLETE, buildEsGoogleCompletePayload, type EsGoogleCompleteData } from "@/lib/signup/es-contract";
import { buildFlGoogleCompletePayload, type FlGoogleCompleteData } from "@/lib/signup/fl-contract";
import type { GoogleFlowState } from "@/lib/signup/google-flow";
import { PERMISOS_CL } from "@/lib/signup/permisos-cl";
import { PERMISOS_ES } from "@/lib/signup/permisos-es";
import { PERMISOS_FL } from "@/lib/signup/permisos-fl";
import type { Country } from "../AccessScreen";
import { ConsentCard, FnaceCpFields, NombreField, PermisoSelect, ProfesionalCheckbox, TelField } from "../fields";
import ScreenHeader from "../ScreenHeader";
import { GenericAlert, PrimaryButton, labelClass } from "../ui";
import GoogleScreen from "./GoogleScreen";

type CompleteState = Extract<GoogleFlowState, { view: "complete" }>;

// Datos de todos los países; cada uno solo muestra y envía los suyos
type CompleteData = EsGoogleCompleteData & FlGoogleCompleteData;

const EMPTY_DATA: CompleteData = { ...EMPTY_ES_GOOGLE_COMPLETE, tel: "" };

const SITE_CONFIG = {
  es: { permisos: PERMISOS_ES, consent: CONSENT_ES },
  cl: { permisos: PERMISOS_CL, consent: CONSENT_CL },
  fl: { permisos: PERMISOS_FL, consent: CONSENT_FL },
} as const;

// Campos con representación visual; el resto (site, registration_token, platform…) va a la alerta genérica
function renderedFields(site: Country, askNombre: boolean): string[] {
  if (site === "es") {
    return [...(askNombre ? ["nombre"] : []), "fnace", "cp", "profesional", "permiso", "legon", "pubon"];
  }
  if (site === "fl") return ["tel", "permiso", "legon"];
  return ["permiso", "legon"];
}

function buildPayload(site: Country, d: CompleteData, token: string, askNombre: boolean) {
  if (site === "es") return buildEsGoogleCompletePayload(d, token, askNombre);
  if (site === "fl") return buildFlGoogleCompletePayload(d, token);
  return buildClGoogleCompletePayload(d, token);
}

type GoogleCompleteScreenProps = {
  site: Country;
  state: CompleteState;
  pending: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onBack: () => void;
};

export default function GoogleCompleteScreen({ site, state, pending, onSubmit, onBack }: GoogleCompleteScreenProps) {
  const [data, setData] = useState<CompleteData>(EMPTY_DATA);
  const askNombre = site === "es" && state.name === null;
  const { permisos, consent } = SITE_CONFIG[site];
  const errors = state.errors;
  const onChange = (patch: Partial<CompleteData>) => setData((d) => ({ ...d, ...patch }));

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    onSubmit(buildPayload(site, data, state.registrationToken, askNombre));
  };

  const shown = renderedFields(site, askNombre);
  const extraMessages = Object.entries(errors)
    .filter(([field]) => !shown.includes(field))
    .flatMap(([, messages]) => messages);

  return (
    <GoogleScreen>
      <ScreenHeader title="Completa el registro" onBack={onBack} backDisabled={pending} />
      <div className="px-5">
        <GenericAlert show={state.generic} extraMessages={extraMessages} />
      </div>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col">
        <section className="mx-5 rounded-2xl bg-white p-5">
          <p className={labelClass}>Email</p>
          <p id="google-email" className="mb-4 text-sm text-zinc-900">
            {state.email}
          </p>
          {askNombre && (
            <NombreField value={data.nombre} messages={errors.nombre} onChange={(nombre) => onChange({ nombre })} />
          )}
          {site === "es" && (
            <>
              <FnaceCpFields fnace={data.fnace} cp={data.cp} errors={errors} onChange={onChange} />
              <div className="mb-3">
                <ProfesionalCheckbox
                  checked={data.profesional}
                  messages={errors.profesional}
                  onChange={(profesional) => onChange({ profesional })}
                />
              </div>
            </>
          )}
          {site === "fl" && <TelField value={data.tel} messages={errors.tel} onChange={(tel) => onChange({ tel })} />}
          <PermisoSelect
            value={data.permiso}
            permisos={permisos}
            messages={errors.permiso}
            onChange={(permiso) => onChange({ permiso })}
          />
        </section>
        <ConsentCard
          consent={consent}
          legon={data.legon}
          pubon={site === "es" ? data.pubon : undefined}
          errors={errors}
          onChange={onChange}
        />
        <div className="mt-8 border-t border-zinc-200 px-8 pt-5">
          <PrimaryButton pending={pending}>Crear cuenta</PrimaryButton>
        </div>
      </form>
    </GoogleScreen>
  );
}
