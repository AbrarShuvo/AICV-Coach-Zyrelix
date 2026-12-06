import { h } from "./dom";
import { icon } from "./icons";
import { createSheet } from "./sheet";
import { toast } from "./toast";
import { downloadText } from "./download";
import { backupFileName, exportCvJson, parseCvJson } from "../cv/backup";
import { createVersion, deleteVersion, duplicateVersion, exportVersionsJson, getActiveVersionId, importVersionsJson, listVersions, loadVersion, setActiveVersionId } from "../cv/versions";
import { isCvEmpty } from "../cv/types";
import type { CvData } from "../cv/types";

type Deps = {
  getCv: () => CvData;
  /** Replace the CV in the editor (already validated and sanitised). */
  setCv: (cv: CvData) => void;
  /** Wipe the CV, the ledger and preferences from this device and reset the editor. */
  wipe: () => void;
};

/** "Your data" side sheet: export, import and clear everything from this device. */
export const createDataSheet = ({ getCv, setCv, wipe }: Deps): { el: HTMLElement; open: () => void } => {
  const sheet = createSheet("Your data");
  const message = h("p", { class: "muted", role: "status" });
  const confirmHost = h("div");

  const say = (text: string, isError = false): void => {
    message.textContent = text;
    message.className = isError ? "error-text" : "muted";
  };

  const askConfirm = (question: string, yesLabel: string, onYes: () => void): void => {
    const yes = h("button", { type: "button", class: "btn btn-warn", onclick: () => { confirmHost.replaceChildren(); onYes(); } }, yesLabel);
    confirmHost.replaceChildren(
      h(
        "div",
        { class: "confirm-box", role: "alertdialog", "aria-label": "Please confirm" },
        h("p", null, question),
        h("div", { class: "row" }, yes, h("button", { type: "button", class: "btn", onclick: () => { confirmHost.replaceChildren(); say("Cancelled. Nothing changed."); } }, "Cancel")),
      ),
    );
    yes.focus();
  };

  const fileInput = h("input", { type: "file", id: "import-file", class: "sr-only", accept: ".json,application/json" }) as HTMLInputElement;
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    void file
      .text()
      .then((text) => {
        const result = parseCvJson(text);
        if (!result.ok) {
          say(result.error, true);
          return;
        }
        const apply = (): void => {
          setCv(result.cv);
          say("Backup restored.");
          toast("Backup restored");
        };
        if (isCvEmpty(getCv())) apply();
        else askConfirm("Replace your current CV with the one in this file? Download a backup first if you want to keep the current one.", "Yes, replace it", apply);
      })
      .catch(() => say("Could not read that file.", true));
  });

  const versionsList = h("div", { class: "versions-list" });
  const versionName = h("input", { type: "text", id: "version-name", placeholder: "Version name, e.g. Data Analyst – Acme" }) as HTMLInputElement;
  const versionsFileInput = h("input", { type: "file", id: "versions-import-file", class: "sr-only", accept: ".json,application/json" }) as HTMLInputElement;

  /** Re-renders the version list from storage. Called after every versions action. */
  const renderVersions = (): void => {
    versionsList.replaceChildren();
    const versions = listVersions();
    const activeId = getActiveVersionId();
    if (versions.length === 0) {
      versionsList.append(h("p", { class: "muted" }, "No versions yet. Save the current CV as a version below."));
      return;
    }
    for (const v of versions) {
      const isActive = v.id === activeId;
      const row = h(
        "div",
        { class: "version-row" },
        h("div", null, h("strong", null, v.name), h("p", { class: "mono" }, `${isActive ? "Open now: " : ""}${new Date(v.updatedAt).toLocaleDateString()}`)),
        h(
          "div",
          { class: "row" },
          isActive
            ? null
            : h("button", { type: "button", class: "btn", onclick: () => {
                const loaded = loadVersion(v.id);
                if (!loaded) {
                  say(`Could not open “${v.name}”.`, true);
                  return;
                }
                setActiveVersionId(v.id);
                setCv(loaded);
                renderVersions();
                say(`Opened “${v.name}”. Edits now save into this version.`);
              } }, "Open"),
          h("button", { type: "button", class: "btn", onclick: () => {
            const copy = duplicateVersion(v.id, `Copy of ${v.name}`);
            if (!copy) {
              say(`Could not duplicate “${v.name}”.`, true);
              return;
            }
            renderVersions();
            say(`Duplicated “${v.name}” as “${copy.name}”.`);
          } }, "Duplicate"),
          versions.length > 1
            ? h("button", { type: "button", class: "btn", onclick: () => askConfirm(`Delete the “${v.name}” version? Your current CV stays as it is.`, "Yes, delete it", () => {
                if (!deleteVersion(v.id)) {
                  say(`Could not delete “${v.name}”.`, true);
                  return;
                }
                renderVersions();
                say(`Deleted “${v.name}”.`);
              }) }, "Delete")
            : null,
        ),
      );
      versionsList.append(row);
    }
  };
  versionsFileInput.addEventListener("change", () => {
    const file = versionsFileInput.files?.[0];
    versionsFileInput.value = "";
    if (!file) return;
    void file
      .text()
      .then((text) => {
        const result = importVersionsJson(text);
        renderVersions();
        say(result.ok ? `Imported ${result.imported} version${result.imported === 1 ? "" : "s"}.` : `Import failed: ${result.errors.join("; ") || "bad file"}.`, !result.ok);
      })
      .catch(() => say("Could not read that file.", true));
  });
  renderVersions();

  sheet.body.append(
    h("p", { class: "muted" }, "Your CV lives only in this browser. Nothing is uploaded unless you use an AI action, and the privacy ledger shows exactly what was sent."),
    h("h3", { class: "sheet-h" }, "Back up"),
    h("p", { class: "muted" }, "Save your CV as a small JSON file. The privacy ledger is not included."),
    h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: () => {
      const cv = getCv();
      downloadText(backupFileName(cv), exportCvJson(cv));
      say("Backup downloaded.");
      toast("Backup downloaded");
    } }, icon("download"), "Download backup (JSON)")),
    h("h3", { class: "sheet-h" }, "Restore"),
    h("div", { class: "row" }, h("label", { class: "btn file-btn", for: "import-file" }, icon("upload"), "Restore from a backup file", fileInput)),
    h("h3", { class: "sheet-h" }, "Versions"),
    h("p", { class: "muted" }, "Keep more than one CV on this device, a general one and one per role, for example. Edits always save into the open version."),
    versionsList,
    h("div", { class: "field" }, h("label", { for: "version-name" }, "Save the current CV as a new version"), versionName),
    h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: () => {
      const name = versionName.value.trim();
      if (!name) {
        say("Give the version a name first.", true);
        versionName.focus();
        return;
      }
      const created = createVersion(name, getCv());
      if (!created) {
        say("Could not save that version (20 is the most).", true);
        return;
      }
      setActiveVersionId(created.id);
      versionName.value = "";
      renderVersions();
      say(`Saved “${created.name}” and opened it.`);
    } }, icon("plus"), "Save current as new version")),
    h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: () => {
      downloadText("ai-cv-coach-versions.json", exportVersionsJson());
      say("All versions downloaded.");
    } }, icon("download"), "Export all versions (JSON)"), h("label", { class: "btn file-btn", for: "versions-import-file" }, icon("upload"), "Import versions file", versionsFileInput)),
    h("h3", { class: "sheet-h" }, "Clear"),
    h("p", { class: "muted" }, "Deletes your CV, your privacy ledger and your settings from this device."),
    h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: () => askConfirm("This deletes everything this app stored on this device. It cannot be undone.", "Yes, delete everything", () => { wipe(); say("Everything was removed from this device."); toast("Everything was removed from this device"); }) }, icon("trash-2"), "Clear all my data")),
    confirmHost,
    message,
  );

  return { el: sheet.el, open: sheet.open };
};
