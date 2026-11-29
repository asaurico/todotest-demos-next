// "Completa el registro" (resultado C) por país: campos, 422 en línea con el mismo token, 201, conflictos,
// token reutilizado/reemplazado/caducado y doble envío
import type { Page } from "@playwright/test";
import { API, continueWithGoogle, expect, test, presetCredential, notice } from "./fixtures";

const GOO_004 = "La solicitud ha caducado. Vuelve a continuar con Google";
type Site = "es" | "cl" | "fl";

async function openComplete(page: Page, site: Site, credential = "mock-google-new") {
  await presetCredential(page, credential);
  await page.goto(`/${site}`);
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Completa el registro" })).toBeVisible();
}

async function fillValid(page: Page, site: Site) {
  if (site === "es") {
    await page.locator("#fnace").fill("2000-01-02");
    await page.locator("#cp").fill("28001");
    await page.locator("#permiso").selectOption("B");
  }
  if (site === "cl") await page.locator("#permiso").selectOption("CHB");
  if (site === "fl") {
    await page.locator("#tel").fill("+13055550123");
    await page.locator("#permiso").selectOption("FLD");
  }
  await page.locator("#legon").check();
}

const submit = (page: Page) => page.getByRole("button", { name: "Crear cuenta" }).click();

async function expectRestart(page: Page, message: string) {
  await expect(notice(page)).toHaveText(message);
  await expect(page.getByTestId("gis-button")).toBeVisible();
}

const KEYS: Record<Site, string[]> = {
  es: ["cp", "fnace", "legon", "permiso", "platform", "profesional", "pubon", "registration_token", "site"],
  cl: ["legon", "permiso", "platform", "registration_token", "site"],
  fl: ["legon", "permiso", "platform", "registration_token", "site", "tel"],
};

const VISIBLE: Record<Site, string[]> = {
  es: ["#fnace", "#cp", "#profesional", "#permiso", "#legon", "#pubon"],
  cl: ["#permiso", "#legon"],
  fl: ["#tel", "#permiso", "#legon"],
};

const ABSENT: Record<Site, string[]> = {
  es: ["#nombre", "#tel", "#email"],
  cl: ["#nombre", "#fnace", "#cp", "#profesional", "#tel", "#pubon", "#email"],
  fl: ["#nombre", "#fnace", "#cp", "#profesional", "#pubon", "#email"],
};

for (const site of ["es", "cl", "fl"] as const) {
  test(`${site}: campos del país, 422 en línea, reenvío con el mismo token y 201`, async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/register/google/complete")) bodies.push(r.postDataJSON());
    });
    await openComplete(page, site);
    await expect(page.locator("#google-email")).toHaveText("mock-new@example.com");
    for (const id of VISIBLE[site]) await expect(page.locator(id)).toBeVisible();
    for (const id of ABSENT[site]) await expect(page.locator(id)).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);

    await submit(page);
    await expect(page.locator("#err-permiso")).toBeVisible();
    await expect(page.locator("#err-legon")).toBeVisible();
    if (site === "es") await expect(page.locator("#err-fnace")).toBeVisible();
    if (site === "fl") await expect(page.locator("#err-tel")).toBeVisible();

    await fillValid(page, site);
    await submit(page);
    await expect(page.getByText("Usuario n.º 9003")).toBeVisible();
    expect(bodies).toHaveLength(2);
    expect(String(bodies[0].registration_token)).toHaveLength(64);
    expect(bodies[1].registration_token).toBe(bodies[0].registration_token);
    expect(Object.keys(bodies[1]).sort()).toEqual(KEYS[site]);
    expect(bodies[1]).toMatchObject({ site, platform: "web" });

    // El token consumido ya no sirve
    const reuse = await page.request.post(`${API}/register/google/complete`, { data: bodies[1] });
    expect(reuse.status()).toBe(410);
  });
}

test("es sin nombre de Google pide el nombre", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/register/google/complete")) bodies.push(r.postDataJSON());
  });
  await openComplete(page, "es", "mock-google-new-noname");
  await expect(page.locator("#nombre")).toBeVisible();
  await fillValid(page, "es");
  await submit(page);
  await expect(page.locator("#err-nombre")).toBeVisible();
  await page.locator("#nombre").fill("Ana Pérez");
  await submit(page);
  await expect(page.getByText("Usuario n.º 9003")).toBeVisible();
  expect(bodies[1].nombre).toBe("Ana Pérez");
});

test("conflicto de registro vuelve al acceso con el aviso", async ({ page }) => {
  await openComplete(page, "cl", "mock-google-new-conflict");
  await fillValid(page, "cl");
  await submit(page);
  await expectRestart(page, "Ya existe una cuenta con este email. Vuelve a continuar con Google");
});

test("RF1: un nuevo inicio con Google para el mismo sub invalida el registro abierto", async ({ page }) => {
  await openComplete(page, "cl");
  const res = await page.request.post(`${API}/register/google`, {
    data: { id_token: "mock-google-new", site: "cl", platform: "web" },
  });
  expect(res.status()).toBe(202);
  await fillValid(page, "cl");
  await submit(page);
  await expectRestart(page, GOO_004);
});

test("RF4: el token caduca mientras se rellena el formulario", async ({ page }) => {
  await openComplete(page, "fl", "mock-google-new-expiring");
  await fillValid(page, "fl");
  await page.waitForTimeout(2500);
  await submit(page);
  await expectRestart(page, GOO_004);
  await expect(page.locator("#tel")).toHaveCount(0);
});

test("RF2: doble clic en Crear cuenta envía una sola petición", async ({ page }) => {
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/register/google/complete")) calls++;
  });
  await page.route("**/register/google/complete", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await openComplete(page, "cl");
  await fillValid(page, "cl");
  await page.getByRole("button", { name: "Crear cuenta" }).dblclick();
  await expect(page.getByText("Usuario n.º 9003")).toBeVisible();
  expect(calls).toBe(1);
});
