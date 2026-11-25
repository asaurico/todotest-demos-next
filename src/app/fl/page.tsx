// Pantalla "Acceso" de Estados Unidos (site fl)
import type { Metadata } from "next";
import AccessScreen from "@/components/signup/AccessScreen";

export const metadata: Metadata = { title: "Acceso · Estados Unidos" };

export default function Page() {
  return <AccessScreen country="fl" />;
}
