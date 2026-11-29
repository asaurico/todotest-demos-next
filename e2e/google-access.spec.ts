// "Continuar con Google" en la pantalla "Acceso": botón, cancelación, resultado A y errores del intercambio
import { API, continueWithGoogle, expect, setCredential, test, presetCredential, notice } from "./fixtures";

const GENERIC = "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.";

for (const site of ["es", "cl", "fl"] as const) {
  test(`botón de Google en ${site} y cuerpo del intercambio`, async ({ page }) => {
    await presetCredential(page, "mock-google-new");
    await page.goto(`/${site}`);
    await expect(page.getByTestId("gis-button")).toBeVisible();
    const request = page.waitForRequest("**/register/google");
    await continueWithGoogle(page);
    expect((await request).postDataJSON()).toEqual({ id_token: "mock-google-new", site, platform: "web" });
    await expect(page.getByRole("heading", { name: "Completa el registro" })).toBeVisible();
  });
}

test("cancelar el selector de Google no hace nada", async ({ page }) => {
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/register/google")) calls++;
  });
  await presetCredential(page, "__cancel__");
  await page.goto("/es");
  await continueWithGoogle(page);
  await page.waitForTimeout(500);
  expect(calls).toBe(0);
  await expect(notice(page)).toHaveCount(0);
  await expect(page.getByTestId("gis-button")).toBeVisible();
});

test("cuenta vinculada entra; cerrar sesión llama a /logout con el Bearer una sola vez y vuelve al inicio", async ({ page }) => {
  const logouts: { auth: string | null; body: string | null }[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/logout") && r.method() === "POST") {
      logouts.push({ auth: r.headers()["authorization"] ?? null, body: r.postData() });
    }
  });
  await presetCredential(page, "mock-google-linked");
  await page.goto("/cl");
  const exchange = page.waitForResponse("**/register/google");
  await continueWithGoogle(page);
  const session = await (await exchange).json();
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
  await expect(page.getByText("Usuario n.º 9001")).toBeVisible();
  const logoutResponse = page.waitForResponse("**/logout");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  expect((await logoutResponse).status()).toBe(204);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "TT DEMO" })).toBeVisible();
  expect(logouts).toEqual([{ auth: `Bearer ${session.token}`, body: null }]);
  // El token ya está revocado en el mock
  const again = await page.request.post(`${API}/logout`, { headers: { Authorization: `Bearer ${session.token}` } });
  expect(again.status()).toBe(401);
});

for (const failure of ["500", "network"] as const) {
  test(`cerrar sesión con fallo de /logout (${failure}) vuelve igualmente al inicio sin error`, async ({ page }) => {
    await page.route("**/logout", (route) =>
      failure === "500"
        ? route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"Error"}' })
        : route.abort("failed"),
    );
    await presetCredential(page, "mock-google-linked");
    await page.goto("/es");
    await continueWithGoogle(page);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "TT DEMO" })).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });
}

test("doble clic en Cerrar sesión envía una sola petición y el botón se desactiva", async ({ page }) => {
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/logout") && r.method() === "POST") calls++;
  });
  await page.route("**/logout", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await presetCredential(page, "mock-google-linked");
  await page.goto("/fl");
  await continueWithGoogle(page);
  const button = page.getByRole("button", { name: "Cerrar sesión" });
  await button.dblclick();
  await expect(button).toBeDisabled();
  await expect(page).toHaveURL("/");
  expect(calls).toBe(1);
});

test("email de Google no verificado muestra el aviso y la sugerencia", async ({ page }) => {
  await presetCredential(page, "mock-google-unverified");
  await page.goto("/es");
  await continueWithGoogle(page);
  const alert = notice(page);
  await expect(alert).toContainText("La cuenta de Google no tiene un email verificado");
  await expect(alert).toContainText("Puedes registrarte o iniciar sesión con tu email.");
});

test("429, 500 y token desconocido muestran el error genérico y el botón sigue funcionando", async ({ page }) => {
  await page.goto("/fl");
  for (const credential of ["mock-google-429", "mock-google-500", "no-es-un-token"]) {
    await setCredential(page, credential);
    await continueWithGoogle(page);
    await expect(notice(page)).toHaveText(GENERIC);
  }
  await setCredential(page, "mock-google-linked");
  await continueWithGoogle(page);
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
});
