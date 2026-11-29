// Pantalla "Iniciar sesión" por email de España
import type { Metadata } from "next";
import EmailLoginScreen from "@/components/signup/login/EmailLoginScreen";

export const metadata: Metadata = { title: "Iniciar sesión · España" };

export default function Page() {
  return <EmailLoginScreen site="es" />;
}
