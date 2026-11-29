// Modo con estado del mock (JWT sin firmar, como un token real de Google): C → A, y B con la contraseña del registro por email
import { continueWithGoogle, expect, test, unsignedJwt, presetCredential } from "./fixtures";

test("identidad nueva: completar el registro y después entrar directamente", async ({ page }) => {
  const run = Date.now();
  await presetCredential(page, unsignedJwt({ sub: `e2e-${run}`, email: `e2e-${run}@example.com`, name: "E2E", email_verified: true }));
  await page.goto("/cl");
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Completa el registro" })).toBeVisible();
  await page.locator("#permiso").selectOption("CHB");
  await page.locator("#legon").check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/cl");
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
});

test("email registrado por email: vincular con esa contraseña", async ({ page }) => {
  const run = Date.now();
  const email = `pere-${run}@example.com`;
  await page.goto("/es/registro");
  await page.locator("#nombre").fill("Pere");
  await page.locator("#email").fill(email);
  await page.locator("#fnace").fill("1990-05-06");
  await page.locator("#cp").fill("08001");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("#permiso").selectOption("B");
  await page.locator("#password").fill("secret123");
  await page.locator("#password_confirmation").fill("secret123");
  await page.locator("#legon").check();
  await page.getByRole("button", { name: "Confirmar registro" }).click();
  await expect(page.getByText("Te hemos enviado un correo para verificar tu cuenta")).toBeVisible();

  await presetCredential(page, unsignedJwt({ sub: `e2e-b-${run}`, email: email.toUpperCase(), email_verified: true }));
  await page.goto("/es");
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Vincular cuenta" })).toBeVisible();
  await page.locator("#password").fill("secret123");
  await page.getByRole("button", { name: "Vincular y entrar" }).click();
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
});
