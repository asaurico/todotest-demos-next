// Tipos mínimos de Google Identity Services (https://accounts.google.com/gsi/client) usados por el botón
export {};

declare global {
  interface GoogleCredentialResponse {
    // ID token de Google (JWT) que se envía tal cual a /register/google
    credential: string;
    select_by?: string;
  }

  interface GoogleAccountsId {
    initialize(config: {
      client_id: string;
      callback: (response: GoogleCredentialResponse) => void;
      ux_mode?: "popup" | "redirect";
      auto_select?: boolean;
    }): void;
    renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
  }

  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}
