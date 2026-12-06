import { h } from "./dom";

/** Small pill that appears when the browser goes offline. The editor keeps working; only AI needs a connection. */
export const createOfflineIndicator = (): HTMLElement => {
  const pill = h("span", { class: "offline-pill", role: "status", hidden: true });
  const update = (): void => {
    const offline = navigator.onLine === false;
    pill.hidden = !offline;
    pill.textContent = offline ? "Offline: editing still works, AI needs a connection" : "";
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
  return pill;
};
