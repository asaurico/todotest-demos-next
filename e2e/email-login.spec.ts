// Pantalla "Iniciar sesión" por email (demos-email-login): acceso, sesión, errores, no verificado, recuperación y tiempos agotados
import type { Page, Request } from "@playwright/test";
import { API, expect, notice, test } from "./fixtures";

const PW = "mock-password1";
const GENERIC = "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.";
const THROTTLED = "Demasiados intentos. Espera un minuto antes de volver a intentarlo.";
const UNVERIFIED = "Tu email aún no está verificado. Revisa tu correo y pulsa el enlace de verificación.";
const RESEND_SENT = "Te hemos enviado un nuevo correo de verificación.";
const FORGOT_SENT =
  "Si existe una cuenta con este email, te hemos enviado un enlace para crear una nueva contraseña. Revisa tu correo.";
const RESEND_PATH = "/api/v1/users/me/email-verification";
const FORGOT_PATH = "/api/v1/forgot-password";

// Mensajes de consola de cada test: no deben contener tokens ni la contraseña (C-AC5)
let consoleMessages: string[] = [];

test.beforeEach(async ({ page }) => {
  consoleMessages = [];
  page.on("console", (m) => consoleMessages.push(m.text()));
});

test.afterEach(async ({ tokens }) => {
  for (const text of consoleMessages) {
    expect(text).not.toContain(PW);
    for (const token of tokens) expect(text).not.toContain(token);
  }
});

// Cuenta las peticiones POST cuya URL termina en `suffix`
function track(page: Page, suffix: string): Request[] {
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith(suffix)) seen.push(r);
  });
  return seen;
}

async function logCount(page: Page, path: string): Promise<number> {
  const res = await page.request.get(`http://localhost:8011/__mock/requests?path=${encodeURIComponent(path)}`);
  return (await res.json()).requests.length;
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

const resendButton = (page: Page) => page.getByRole("button", { name: "Reenviar correo" });
const panel = (page: Page) => page.getByTestId("login-unverified");

// Registra una cuenta de España por API (queda sin verificar en el mock)
async function registerEs(page: Page, email: string, password: string) {
  const res = await page.request.post(`${API}/register/email`, {
    data: {
      site: "es",
      nombre: "Ana",
      email,
      fnace: "2000-01-02",
      cp: "28001",
      profesional: false,
      permiso: "B",
      platform: "web",
      password,
      password_confirmation: password,
      legon: true,
      pubon: false,
    },
  });
  expect(res.status()).toBe(201);
}

for (const site of ["es", "cl", "fl"] as const) {
  test(`L1 ${site}: acceso → iniciar sesión → atrás y Regístrate`, async ({ page }) => {
    await page.goto(`/${site}`);
    await page.getByRole("link", { name: "Iniciar sesión con e-mail" }).click();
    await expect(page).toHaveURL(`/${site}/iniciar-sesion`);
    await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
    await page.getByRole("button", { name: "Volver", exact: true }).click();
    await expect(page).toHaveURL(`/${site}`);
    await page.goto(`/${site}/iniciar-sesion`);
    await page.getByRole("link", { name: "Regístrate" }).click();
    await expect(page).toHaveURL(`/${site}/registro`);
  });
}

test("L2 verificado entra y cierra sesión", async ({ page }) => {
  const logins = track(page, "/login");
  const logouts = track(page, "/logout");
  await page.goto("/es/iniciar-sesion");
  const response = page.waitForResponse("**/login");
  await submitLogin(page, "mock-login@example.com", PW);
  const { token } = await (await response).json();
  expect(logins[0].postDataJSON()).toEqual({ email: "mock-login@example.com", password: PW });
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
  await expect(page.getByText("Usuario n.º 9201")).toBeVisible();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/");
  expect(logouts.map((r) => r.headers()["authorization"])).toEqual([`Bearer ${token}`]);
});

test("L3 contraseña incorrecta: error, contraseña vacía y reintento", async ({ page }) => {
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-login@example.com", "otra");
  await expect(notice(page)).toContainText("Credenciales incorrectas");
  await expect(page.locator("#password")).toHaveValue("");
  await expect(page.locator("#email")).toHaveValue("mock-login@example.com");
  await page.locator("#password").fill(PW);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toBeVisible();
});

test("L4 vacío → 422 por campo", async ({ page }) => {
  const logins = track(page, "/login");
  await page.goto("/es/iniciar-sesion");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.locator("#email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#password")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("El email es obligatorio", { exact: true })).toBeVisible();
  expect(logins).toHaveLength(1);
});

test("L5 429, 500, red y respuesta mal formada → textos", async ({ page }) => {
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-login-429@example.com", "x");
  await expect(notice(page)).toContainText(THROTTLED);
  await expect(page.locator("#password")).toHaveValue("");
  await submitLogin(page, "mock-login-500@example.com", "x");
  await expect(notice(page)).toContainText(GENERIC);
  await expect(page.locator("#password")).toHaveValue("");

  await page.route("**/login", (route) => route.abort());
  await submitLogin(page, "mock-login@example.com", PW);
  await expect(notice(page)).toContainText(GENERIC);
  await expect(page.locator("#password")).toHaveValue("");
  await page.unroute("**/login");

  await page.route("**/login", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await submitLogin(page, "mock-login@example.com", PW);
  await expect(notice(page)).toContainText(GENERIC);
  await expect(page.getByRole("heading", { name: "Sesión iniciada" })).toHaveCount(0);
  await expect(page.locator("#password")).toHaveValue("");
});

test("L6 no verificado: aviso, un reenvío real y luego simulado", async ({ page, tokens }) => {
  const resends = track(page, "/users/me/email-verification");
  await page.goto("/es/iniciar-sesion");
  const before = await logCount(page, RESEND_PATH);
  await submitLogin(page, "mock-unverified@example.com", PW);
  await expect(panel(page)).toContainText(UNVERIFIED);
  for (let i = 0; i < 3; i++) {
    await resendButton(page).click();
    await expect(panel(page)).toContainText(RESEND_SENT);
  }
  expect(resends).toHaveLength(1);
  const limited = [...tokens].find((t) => t.startsWith("mock-limited-"));
  expect(resends[0].headers()["authorization"]).toBe(`Bearer ${limited}`);
  expect(resends[0].postDataJSON()).toEqual({ site: "es" });
  expect(await logCount(page, RESEND_PATH)).toBe(before + 1);
});

test("L7 RF2/RF3: mismo email simulado tras un nuevo 403; otro email tiene su reenvío real", async ({ page }) => {
  const resends = track(page, "/users/me/email-verification");
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-unverified@example.com", PW);
  await resendButton(page).click();
  await expect(panel(page)).toContainText(RESEND_SENT);
  expect(resends).toHaveLength(1);

  await submitLogin(page, " MOCK-Unverified@Example.com", PW);
  await expect(panel(page)).toContainText(UNVERIFIED);
  await resendButton(page).click();
  await expect(panel(page)).toContainText(RESEND_SENT);
  expect(resends).toHaveLength(1);

  const other = `l7-${Date.now()}@example.com`;
  await registerEs(page, other, "secret123");
  await submitLogin(page, other, "secret123");
  await expect(panel(page)).toContainText(UNVERIFIED);
  await resendButton(page).click();
  await expect(panel(page)).toContainText(RESEND_SENT);
  expect(resends).toHaveLength(2);
});

test("L8 RF1: un reenvío fallido no consume el real", async ({ page }) => {
  const resends = track(page, "/users/me/email-verification");
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-unverified-429@example.com", PW);
  await resendButton(page).click();
  await expect(panel(page)).toContainText("Espera un minuto antes de volver a intentarlo.");
  await resendButton(page).click();
  await expect.poll(() => resends.length).toBe(2);

  let aborted = false;
  await page.route("**/users/me/email-verification", (route) => {
    if (aborted) return route.continue();
    aborted = true;
    return route.abort();
  });
  await submitLogin(page, "mock-unverified@example.com", PW);
  await resendButton(page).click();
  await expect(panel(page)).toContainText(GENERIC);
  await resendButton(page).click();
  await expect(panel(page)).toContainText(RESEND_SENT);
  expect(resends).toHaveLength(4);
});

test("L9 400 código 12: cuenta ya activada", async ({ page }) => {
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-unverified-activated@example.com", PW);
  await resendButton(page).click();
  await expect(page.getByText("Tu cuenta ya está activada. Inicia sesión de nuevo.")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("L10 editar el email borra el aviso", async ({ page }) => {
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-unverified@example.com", PW);
  await expect(panel(page)).toBeVisible();
  await page.locator("#email").press("End");
  await page.locator("#email").pressSequentially("x");
  await expect(panel(page)).toHaveCount(0);
});

test("L11 RF4: doble clic → una petición; atrás desactivado mientras espera", async ({ page }) => {
  const logins = track(page, "/login");
  const resends = track(page, "/users/me/email-verification");
  await page.route("**/login", async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });
  await page.goto("/es/iniciar-sesion");
  await page.locator("#email").fill("mock-unverified@example.com");
  await page.locator("#password").fill(PW);
  await page.getByRole("button", { name: "Iniciar sesión" }).dblclick();
  await expect(page.getByRole("button", { name: "Volver", exact: true })).toBeDisabled();
  await expect(panel(page)).toBeVisible();
  expect(logins).toHaveLength(1);

  await page.route("**/users/me/email-verification", async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });
  await resendButton(page).dblclick();
  await expect(panel(page)).toContainText(RESEND_SENT);
  expect(resends).toHaveLength(1);
});

test("L12 ¿Olvidaste la contraseña? abre la recuperación con el email", async ({ page }) => {
  const forgots = track(page, "/forgot-password");
  await page.goto("/es/iniciar-sesion");
  await page.locator("#email").fill("ana@example.com");
  await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
  await expect(page.getByRole("heading", { name: "Recuperar contraseña" })).toBeVisible();
  await expect(page.getByText("Escribe tu email y te enviaremos un enlace para crear una nueva contraseña.")).toBeVisible();
  await expect(page.locator("#email")).toHaveValue("ana@example.com");
  await expect(page).toHaveURL("/es/iniciar-sesion");
  expect(forgots).toHaveLength(0);
});

test("L13 Enviar enlace: mismo texto para email existente y desconocido; repetible", async ({ page }) => {
  const forgots = track(page, "/forgot-password");
  await page.goto("/es/iniciar-sesion");
  const before = await logCount(page, FORGOT_PATH);
  await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
  await page.locator("#email").fill("mock-login@example.com");
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status")).toContainText(FORGOT_SENT);
  expect(forgots[0].postDataJSON()).toEqual({ email: "mock-login@example.com", site: "es" });

  await page.locator("#email").fill(`nadie-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect.poll(() => forgots.length).toBe(2);
  await expect(page.getByRole("status")).toContainText(FORGOT_SENT);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect.poll(() => forgots.length).toBe(3);
  await expect(page.getByRole("status")).toContainText(FORGOT_SENT);
  await expect(page.getByRole("button", { name: "Enviar enlace" })).toBeEnabled();
  expect(await logCount(page, FORGOT_PATH)).toBe(before + 3);
});

test("L14 recuperación: 422, 429, 500 y doble clic", async ({ page }) => {
  const forgots = track(page, "/forgot-password");
  await page.goto("/es/iniciar-sesion");
  await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
  const send = page.getByRole("button", { name: "Enviar enlace" });
  await page.locator("#email").fill("sin-arroba");
  await send.click();
  await expect(page.locator("#email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("El email debe ser una dirección válida.")).toBeVisible();
  await page.locator("#email").fill("mock-forgot-429@example.com");
  await send.click();
  await expect(notice(page)).toContainText(THROTTLED);
  await page.locator("#email").fill("mock-forgot-500@example.com");
  await send.click();
  await expect(notice(page)).toContainText(GENERIC);

  await page.route("**/forgot-password", async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });
  const count = forgots.length;
  await page.locator("#email").fill("doble@example.com");
  await send.dblclick();
  await expect(page.getByRole("status")).toContainText(FORGOT_SENT);
  expect(forgots.length).toBe(count + 1);
});

test("L15 volver conserva el email y no toca el no verificado", async ({ page }) => {
  const resends = track(page, "/users/me/email-verification");
  await page.goto("/es/iniciar-sesion");
  await submitLogin(page, "mock-unverified@example.com", PW);
  await resendButton(page).click();
  await expect(panel(page)).toContainText(RESEND_SENT);

  await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
  await page.getByRole("button", { name: "Volver a iniciar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  await expect(panel(page)).toBeVisible();
  await resendButton(page).click();
  await expect(panel(page)).toContainText(RESEND_SENT);
  expect(resends).toHaveLength(1);

  await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
  await page.locator("#email").fill("otra@example.com");
  await page.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  await expect(page.locator("#email")).toHaveValue("otra@example.com");
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL("/es/iniciar-sesion");
});

test("L15 cl: atrás desde la recuperación se queda en la ruta", async ({ page }) => {
  await page.goto("/cl/iniciar-sesion");
  await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
  await page.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(page).toHaveURL("/cl/iniciar-sesion");
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
});

test.describe("L16 C-AC8: tiempo agotado a los 10 s (reloj simulado)", () => {
  test("login", async ({ page }) => {
    await page.clock.install();
    await page.goto("/es/iniciar-sesion");
    await page.route("**/login", () => {
      // Retenida: nunca responde
    });
    const held = page.waitForRequest("**/login");
    await submitLogin(page, "mock-login@example.com", PW);
    await held;
    const submit = page.getByRole("button", { name: "Iniciar sesión" });
    await page.clock.fastForward(9_000);
    await expect(submit).toBeDisabled();
    await expect(notice(page)).toHaveCount(0);
    await page.clock.fastForward(1_100);
    await expect(notice(page)).toContainText(GENERIC);
    await expect(submit).toBeEnabled();
    await expect(page.locator("#password")).toHaveValue("");
  });

  test("reenvío (el agotado no consume el real)", async ({ page }) => {
    const resends = track(page, "/users/me/email-verification");
    await page.clock.install();
    await page.goto("/es/iniciar-sesion");
    await submitLogin(page, "mock-unverified@example.com", PW);
    await expect(panel(page)).toBeVisible();
    await page.route("**/users/me/email-verification", () => {
      // Retenida: nunca responde
    });
    await resendButton(page).click();
    await expect.poll(() => resends.length).toBe(1);
    await page.clock.fastForward(10_100);
    await expect(panel(page)).toContainText(GENERIC);
    await page.unroute("**/users/me/email-verification");
    await resendButton(page).click();
    await expect(panel(page)).toContainText(RESEND_SENT);
    expect(resends).toHaveLength(2);
  });

  test("recuperación", async ({ page }) => {
    await page.clock.install();
    await page.goto("/es/iniciar-sesion");
    await page.getByRole("button", { name: "¿Olvidaste la contraseña?" }).click();
    await page.route("**/forgot-password", () => {
      // Retenida: nunca responde
    });
    const held = page.waitForRequest("**/forgot-password");
    await page.locator("#email").fill("ana@example.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    await held;
    await page.clock.fastForward(10_100);
    await expect(notice(page)).toContainText(GENERIC);
    await expect(page.getByRole("button", { name: "Enviar enlace" })).toBeEnabled();
  });
});

test("L17 paridad §6.4: con una petición en curso no se puede editar el email ni volver a enviar", async ({ page }) => {
  // Un 403 tardío siempre corresponde al email visible: el campo está desactivado mientras /login espera
  await page.route("**/login", async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  await page.goto("/es/iniciar-sesion");
  await page.locator("#email").fill("mock-unverified@example.com");
  await page.locator("#password").fill(PW);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.locator("#email")).toBeDisabled();
  await expect(page.locator("#email")).toHaveValue("mock-unverified@example.com");
  await expect(panel(page)).toContainText(UNVERIFIED);
  await expect(page.locator("#email")).toHaveValue("mock-unverified@example.com");

  // Con un reenvío en curso no se puede iniciar otro login (ni editar el email), así que
  // ninguna respuesta tardía del reenvío puede caer sobre el panel de un token más nuevo
  await page.route("**/users/me/email-verification", async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  await resendButton(page).click();
  await expect(page.getByRole("button", { name: "Iniciar sesión" })).toBeDisabled();
  await expect(page.locator("#email")).toBeDisabled();
  await expect(resendButton(page)).toBeDisabled();
  await expect(panel(page)).toContainText(RESEND_SENT);
});
