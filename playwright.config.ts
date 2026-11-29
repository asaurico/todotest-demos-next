// Tests e2e (Playwright) contra el servidor mock y un build de producción con valores de prueba.
// El build e2e sobrescribe .next: volver a ejecutar `npm run build` antes de cualquier `next start` manual.
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node scripts/mock-api.mjs",
      port: 8011,
      env: { MOCK_API_PORT: "8011", MOCK_RATE_LIMIT: "10000" },
      reuseExistingServer: false,
    },
    {
      // process.env tiene prioridad sobre .env.local: el build usa el mock y un client ID ficticio
      command: "npm run build && npx next start -p 3100",
      url: "http://localhost:3100/",
      timeout: 300_000,
      env: {
        NEXT_PUBLIC_API_BASE_URL: "http://localhost:8011/api/v1",
        NEXT_PUBLIC_GOOGLE_CLIENT_ID: "e2e-dummy.apps.googleusercontent.com",
      },
      reuseExistingServer: false,
    },
  ],
});
