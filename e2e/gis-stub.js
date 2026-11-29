// Stub de Google Identity Services SOLO para los e2e: se sirve interceptando accounts.google.com/gsi/client.
// Nunca forma parte de la app. El botón usa window.__gisCredential como ID token ("__cancel__" = selector cerrado).
(() => {
  let config = null;
  window.google = {
    accounts: {
      id: {
        initialize(c) {
          config = c;
          window.__gisInitCount = (window.__gisInitCount ?? 0) + 1;
        },
        renderButton(el) {
          el.innerHTML = "";
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.testid = "gis-button";
          button.textContent = "Continuar con Google";
          button.addEventListener("click", () => {
            const credential = window.__gisCredential ?? "mock-google-new";
            if (credential === "__cancel__") return;
            config?.callback({ credential, select_by: "btn" });
          });
          el.appendChild(button);
        },
        prompt() {},
        cancel() {},
        disableAutoSelect() {},
      },
    },
  };
})();
