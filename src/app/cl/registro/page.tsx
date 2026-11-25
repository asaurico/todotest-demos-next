// Registro de Chile por email (2 pasos)
import type { Metadata } from "next";
import ClEmailSignup from "@/components/signup/ClEmailSignup";

export const metadata: Metadata = { title: "Registro · Chile" };

export default function Page() {
  return <ClEmailSignup />;
}
