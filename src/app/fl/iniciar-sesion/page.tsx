// Pantalla "Iniciar sesión" por email de Estados Unidos
import type { Metadata } from "next";
import EmailLoginScreen from "@/components/signup/login/EmailLoginScreen";

export const metadata: Metadata = { title: "Iniciar sesión · Estados Unidos" };

export default function Page() {
  return <EmailLoginScreen site="fl" />;
}
