// Pantalla "Iniciar sesión" por email de Chile
import type { Metadata } from "next";
import EmailLoginScreen from "@/components/signup/login/EmailLoginScreen";

export const metadata: Metadata = { title: "Iniciar sesión · Chile" };

export default function Page() {
  return <EmailLoginScreen site="cl" />;
}
