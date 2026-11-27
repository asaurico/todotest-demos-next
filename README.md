This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## TT DEMO: registro multi-país (multi-country-signup)

Rutas: `/` (selección de país), `/es`, `/cl`, `/fl` (pantalla "Acceso"; `/fl` es Estados Unidos) y `/es/registro`, `/cl/registro`, `/fl/registro` (registro por email en 2 pasos).

### Configuración de la API

Copia `.env.example` a `.env.local` (no se commitea) y ajusta `NEXT_PUBLIC_API_BASE_URL`:

- Backend Laravel local: `http://localhost:8000/api/v1`
- Servidor mock: `http://localhost:8001/api/v1`

Nunca uses una URL de producción o de test. La variable se incrusta en el build: tras cambiarla, reinicia `npm run dev` o vuelve a ejecutar `npm run build`.

### Servidor mock

`npm run mock:api` arranca un mock sin dependencias de `POST /register/email/validate` y `POST /register/email` (puerto `MOCK_API_PORT`, por defecto 8001), con CORS `*` y límites de 20/min (validate) y 20/min (register) por IP. Reglas por `site` en el paso 1 (validate y registro): `es` (nombre, email, fnace, cp, profesional), `cl` (email), `fl` (email, tel con `+`). El permiso solo se comprueba en el registro final, sin distinguir mayúsculas: `es` (lista ES, sin `X`), `cl` (`CHB`/`CHC`), `fl` (`FLD`); vacío → "El permiso es necesario.", desconocido → "Permiso desconocido."; validate ignora el permiso. `site` desconocido → 422 solo en `site` ("Site desconocido."). Campos vacíos → 422 por campo; datos completos → 204 / 201.

| Email (parte local) | validate | register |
|---|---|---|
| `mock-429@…` | 429 | 429 |
| `mock-500@…` | 500 `REG-001` | 500 `REG-001` |
| `mock-taken@…` | 422 `email` | 422 `email` |
| `mock-late-taken@…` | 204 | 422 `email` |
| `mock-late-429@…` | 204 | 429 |
| `mock-late-500@…` | 204 | 500 `REG-001` |
| `mock-late-permiso@…` (es, cl, fl) | 204 | 422 `permiso` |
| `mock-late-tel@…` (fl) | 204 | 422 `tel` |

### Tests

`npm test` ejecuta los tests unitarios del contrato (`tests/*.test.mjs`) con el runner nativo de Node (requiere Node ≥ 22.18).
