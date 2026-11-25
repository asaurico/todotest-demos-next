// Pantalla "Acceso" de Chile
import type { Metadata } from "next";
import AccessScreen from "@/components/signup/AccessScreen";

export const metadata: Metadata = { title: "Acceso · Chile" };

export default function Page() {
  return <AccessScreen country="cl" />;
}
