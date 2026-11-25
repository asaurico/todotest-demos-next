// Registro de Estados Unidos (site fl) por email (2 pasos)
import type { Metadata } from "next";
import FlEmailSignup from "@/components/signup/FlEmailSignup";

export const metadata: Metadata = { title: "Registro · Estados Unidos" };

export default function Page() {
  return <FlEmailSignup />;
}
