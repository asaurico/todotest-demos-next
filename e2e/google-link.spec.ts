// Vinculación (resultado B): contraseña de TodoTest, conflictos, token reemplazado/caducado y doble envío
import type { Page } from "@playwright/test";
import { API, continueWithGoogle, expect, setCredential, test, presetCredential, notice } from "./fixtures";

const GOO_004 = "La solicitud ha caducado. Vuelve a continuar con Google";

async function openLink(page: Page, credential = "mock-google-link") {
  await presetCredential(page, credential);
  await page.goto("/es");
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Vincular cuenta" })).toBeVisible();
}

async function submitPassword(page: Page, password: string) {
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Vincular y entrar" }).click();
}

async function expectRestart(page: Page, message: string) {
  await expect(notice(page)).toHaveText(message);
  await expect(page.getByTestId("gis-button")).toBeVisible();
}

test("contraseña incorrecta en línea, reintento con el mismo token y entrada", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/register/google/link")) bodies.push(r.postDataJSON());
  });
  await openLink(page);
  await expect(page.locator("#google-email")).toHaveText("mock-link@example.com");
  await submitPassword(page, "incorrecta");
  await expect(page.locator("#err-password")).toHaveText("Contraseña incorrecta");
  await submitPassword(page, "mock-password1");
  await expect(page.getByText("Usuario n.º 9002")).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(String(bodies[0].link_token)).toHaveLength(64);
  expect(bodies[1].link_token).toBe(bodies[0].link_token);
  expect(Object.keys(bodies[1]).sort()).toEqual(["link_token", "password"]);
});

test("He olvidado la contraseña muestra la ayuda", async ({ page }) => {
  await openLink(page);
  await page.getByRole("button", { name: "He olvidado la contraseña" }).click();
  await expect(page.locator("#forgot-help")).toContainText("He olvidado mi contraseña");
});

test("conflicto de vinculación vuelve al acceso con el aviso", async ({ page }) => {
  await openLink(page, "mock-google-link-conflict");
  await submitPassword(page, "mock-password1");
  await expectRestart(page, "Esta cuenta ya está vinculada a otra cuenta de Google");
});

test("cinco fallos invalidan el token", async ({ page }) => {
  await openLink(page);
  for (let i = 0; i < 5; i++) {
    await submitPassword(page, `mal-${i}`);
    await expect(page.locator("#err-password")).toHaveText("Contraseña incorrecta");
  }
  await submitPassword(page, "mock-password1");
  await expectRestart(page, GOO_004);
});

test("RF1: un nuevo inicio con Google para el mismo sub invalida el token abierto", async ({ page }) => {
  await openLink(page);
  const res = await page.request.post(`${API}/register/google`, {
    data: { id_token: "mock-google-link", site: "es", platform: "web" },
  });
  expect(res.status()).toBe(202);
  await submitPassword(page, "mock-password1");
  await expectRestart(page, GOO_004);
});

test("RF4: el token caduca mientras se escribe la contraseña", async ({ page }) => {
  await openLink(page, "mock-google-link-expiring");
  await page.waitForTimeout(2500);
  await submitPassword(page, "mock-password1");
  await expectRestart(page, GOO_004);
});

test("RF2: doble clic en Vincular y entrar envía una sola petición", async ({ page }) => {
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/register/google/link")) calls++;
  });
  await page.route("**/register/google/link", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await openLink(page);
  await page.locator("#password").fill("mock-password1");
  await page.getByRole("button", { name: "Vincular y entrar" }).dblclick();
  await expect(page.getByText("Usuario n.º 9002")).toBeVisible();
  expect(calls).toBe(1);
});

test("RF5: volver al acceso descarta el token y el botón sigue funcionando", async ({ page }) => {
  await openLink(page);
  await page.getByRole("button", { name: "Volver" }).click();
  await expect(page.getByTestId("gis-button")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await setCredential(page, "mock-google-linked");
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
});
