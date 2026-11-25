// Pantalla "Acceso" de España
import type { Metadata } from "next";
import AccessScreen from "@/components/signup/AccessScreen";

export const metadata: Metadata = { title: "Acceso · España" };

export default function Page() {
  return <AccessScreen country="es" />;
}
