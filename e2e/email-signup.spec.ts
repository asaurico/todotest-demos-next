// Regresión del registro por email (es, cl, fl) tras extraer los bloques de campos
import { expect, test } from "./fixtures";

const DONE = "Te hemos enviado un correo para verificar tu cuenta";

async function fillStep2(page: import("@playwright/test").Page, permiso: string) {
  await page.locator("#permiso").selectOption(permiso);
  await page.locator("#password").fill("secret123");
  await page.locator("#password_confirmation").fill("secret123");
  await page.locator("#legon").check();
  await page.getByRole("button", { name: "Confirmar registro" }).click();
}

test("es: registro completo por email", async ({ page }) => {
  await page.goto("/es/registro");
  await page.locator("#nombre").fill("Ana Pérez");
  await page.locator("#email").fill(`ana-${Date.now()}@example.com`);
  await page.locator("#fnace").fill("2000-01-02");
  await page.locator("#cp").fill("28001");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#pubon")).toBeVisible();
  await fillStep2(page, "B");
  await expect(page.getByText(DONE)).toBeVisible();
});

test("cl: registro completo por email", async ({ page }) => {
  await page.goto("/cl/registro");
  await page.locator("#email").fill(`cl-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#pubon")).toHaveCount(0);
  await fillStep2(page, "CHC");
  await expect(page.getByText(DONE)).toBeVisible();
});

test("fl: registro completo por email", async ({ page }) => {
  await page.goto("/fl/registro");
  await page.locator("#email").fill(`fl-${Date.now()}@example.com`);
  await page.locator("#tel").fill("+13055550123");
  await page.getByRole("button", { name: "Continuar" }).click();
  await fillStep2(page, "FLD");
  await expect(page.getByText(DONE)).toBeVisible();
});

test("es: email ya registrado vuelve al paso 1 con el error", async ({ page }) => {
  await page.goto("/es/registro");
  await page.locator("#nombre").fill("Ana Pérez");
  await page.locator("#email").fill("mock-taken@example.com");
  await page.locator("#fnace").fill("2000-01-02");
  await page.locator("#cp").fill("28001");
  await page.getByRole("button", { name: "Continuar" }).click();
  await fillStep2(page, "B");
  await expect(page.locator("#err-email")).toHaveText("El email ya está registrado.");
  await expect(page.locator("#nombre")).toHaveValue("Ana Pérez");
});
