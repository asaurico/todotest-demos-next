// Fixtures e2e: stub de GIS, recogida de tokens y comprobación de que ningún token llega a URL/almacenamiento
import { readFileSync } from "node:fs";
import path from "node:path";
import { test as base, expect, type Page } from "@playwright/test";

const GIS_STUB = readFileSync(path.join(__dirname, "gis-stub.js"), "utf8");

export const API = "http://localhost:8011/api/v1";

type Fixtures = {
  // Tokens (link_token, registration_token, token de sesión) vistos en las respuestas de Google
  tokens: Set<string>;
};

export const test = base.extend<Fixtures>({
  page: async ({ page }, provide) => {
    await page.route("https://accounts.google.com/**", (route) =>
      route.request().url().includes("/gsi/client")
        ? route.fulfill({ contentType: "text/javascript", body: GIS_STUB })
        : route.abort(),
    );
    await provide(page);
  },
  tokens: [
    async ({ page }, provide) => {
      const tokens = new Set<string>();
      page.on("response", async (res) => {
        // Respuestas con tokens: Google y /login (sesión o token limitado del 403)
        if (!res.url().includes("/register/google") && !res.url().endsWith("/login")) return;
        try {
          const body = await res.json();
          for (const key of ["link_token", "registration_token", "token"]) {
            if (typeof body?.[key] === "string") tokens.add(body[key]);
          }
        } catch {
          // cuerpo vacío o no JSON
        }
      });
      await provide(tokens);
      // Al final de cada test: ningún token en la URL, en el almacenamiento ni en cookies (C-AC3)
      await assertNoTokenLeak(page, tokens);
    },
    { auto: true },
  ],
});

export { expect };

export async function assertNoTokenLeak(page: Page, tokens: Iterable<string>) {
  const url = page.url();
  for (const token of tokens) expect(url).not.toContain(token);
  if (url.startsWith("http")) {
    const storage = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }));
    expect(storage).toEqual({ local: 0, session: 0 });
  }
  expect(await page.context().cookies()).toEqual([]);
}

// ID token que devolverá el botón del stub (antes de navegar)
export async function presetCredential(page: Page, credential: string) {
  await page.addInitScript((c) => {
    (window as unknown as { __gisCredential: string }).__gisCredential = c;
  }, credential);
}

// Cambia el ID token en la página ya cargada
export async function setCredential(page: Page, credential: string) {
  await page.evaluate((c) => {
    (window as unknown as { __gisCredential: string }).__gisCredential = c;
  }, credential);
}

// JWT sin firmar para el modo con estado del mock (el mock no verifica)
export function unsignedJwt(claims: Record<string, unknown>): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "RS256", typ: "JWT" })}.${b64(claims)}.x`;
}

// Pulsa el botón de Google del stub en la pantalla "Acceso" del país
export async function continueWithGoogle(page: Page) {
  await page.getByTestId("gis-button").click();
}

// Aviso de la app (role="alert"), sin el anunciador de rutas de Next (#__next-route-announcer__, también role="alert")
export function notice(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)');
}
