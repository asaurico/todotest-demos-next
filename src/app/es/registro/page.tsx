// Registro ES por email (2 pasos)
import type { Metadata } from "next";
import EsEmailSignup from "@/components/signup/EsEmailSignup";

export const metadata: Metadata = { title: "Registro · España" };

export default function Page() {
  return <EsEmailSignup />;
}
