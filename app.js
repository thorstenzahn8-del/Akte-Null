/* =========================================================
   Akte Null – Der stille Server
   Kern-Engine (PWA, Hubs, Inventar, Pinnwand, Savegame)
   ========================================================= */

(() => {
  "use strict";

  const STORAGE_KEY = "akte_null_save_v1";

  const DEFAULT_STATE = {
    activeHub: "office",
    activeFloorId: null,
    activeRoomId: null,
    activeSuspectId: null,
    loupeActive: false,
    selectedItemId: null,
    inventory: [],
    pins: [],
    summonedSuspects: [],
    flags: {},
    dialogueHistory: {},
    hintStep: 0,
    updatedAt: null
  };

  let state = loadState();
  let deferredInstallPrompt = null;

  const caseData = window.CASE_01_DATA || {
    id: "case01",
    title: "Akte Null – Der stille Server",
    subtitle: "Kapitel 1 · Warte auf Falldaten",
    briefing: "Lege data/case01.js an, um den Fall zu laden.",
    floors: [],
    rooms: {},
    items: {},
    combinations: [],
    labModules: [],
    suspects: {},
    pc: { welcome: "Terminal bereit. Keine Falldaten geladen.", entries: [] },
    hints: [
      "Untersuche zunächst die Räume im Gebäude und sichere sichtbare Spuren.",
      "Prüfe Asservate im Inventar oder bringe Proben ins Forensik-Labor.",
      "Lade Zeugen mit konkreten Erkenntnissen in den Verhörraum ein."
    ]
  };

  // DOM-Referenzen
  const el = {
    statusLabel: document.getElementById("case-status-label"),
    hubTabs: Array.from(document.querySelectorAll(".hub-tab")),
    hubPanels: {
      office: document.getElementById("hub-office"),
      building: document.getElementById("hub-building"),
      lab: document.getElementById("hub-lab"),
      interrogation: document.getElementById("hub-interrogation")
    },
    pinboardGrid: document.getElementById("pinboard-grid"),
    floorBar: document.getElementById("floor-bar"),
    roomList: document.getElementById("room-list"),
    sceneTitle: document.getElementById("scene-title"),
    sceneImage: document.getElementById("scene-image"),
    scenePlaceholder: document.getElementById("scene-placeholder"),
    hotspotLayer: document.getElementById("hotspot-layer"),
    sceneCaption: document.getElementById("scene-caption"),
    btnLoupe: document.getElementById("btn-toggle-loupe"),
    btnSummon: document.getElementById("btn-summon-suspect"),
    labRack: document.getElementById("lab-rack"),
    suspectList: document.getElementById("suspect-list"),
    dialogueStage: document.getElementById("dialogue-stage"),
    inventoryStrip: document.getElementById("inventory-strip"),
    inventoryHint: document.getElementById("inventory-hint"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    modalFooter: document.getElementById("modal-footer"),
    modalClose: document.getElementById("modal-close"),
    toastRegion: document.getElementById("toast-region"),
    btnHints: document.getElementById("btn-hints"),
    btnSaveInfo: document.getElementById("btn-save-info"),
    btnInstall: document.getElementById("btn-install"),
    btnDossier: document.getElementById("btn-open-dossier"),
    btnPc: document.getElementById("btn-open-pc"),
    btnAddNote: document.getElementById("btn-add-note")
  };

  // =========================================================
  // Persistenz & Hilfsfunktionen
  // =========================================================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast("Spielstand konnte nicht gespeichert werden.");
    }
  }

  function toast(message) {
    const item = document.createElement("div");
    item.className = "toast";
    item.textContent = message;
    el.toastRegion.appendChild(item);
    setTimeout(() => item.remove(), 3200);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function sceneBannerHtml(src, alt) {
    return `
      <div class="stage-scene-banner">
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />
      </div>
    `;
  }

  function modalPreviewHtml(src, alt) {
    return `<img class="modal-scene-preview" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
  }

  function bindFallbackImages(container) {
    container?.querySelectorAll("img").forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          const banner = img.closest(".stage-scene-banner");
          if (banner) {
            banner.style.display = "none";
          } else {
            img.style.display = "none";
          }
        },
        { once: true }
      );
    });
  }

  // =========================================================
  // Modal-Steuerung
  // =========================================================
  function openModal(title, bodyHtml, footerButtons = []) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = bodyHtml;
    bindFallbackImages(el.modalBody);
    el.modalFooter.innerHTML = "";

    footerButtons.forEach((btnCfg) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `btn ${btnCfg.variant \vert{}\vert{} "btn--ghost"}`; button.textContent = btnCfg.label; button.addEventListener("click", () => btnCfg.onClick?.(closeModal)); el.modalFooter.appendChild(button); });  el.modalBackdrop.hidden = false; }  function closeModal() { el.modalBackdrop.hidden = true; el.modalBody.innerHTML = ""; el.modalFooter.innerHTML = ""; }  // ========================================================= // Hub-Navigation // ========================================================= function switchHub(hubId) { if (!el.hubPanels[hubId]) return; state.activeHub = hubId; saveState();  el.hubTabs.forEach((tab) => { const active = tab.dataset.hub === hubId; tab.classList.toggle("is-active", active); tab.setAttribute("aria-selected", String(active)); });  Object.entries(el.hubPanels).forEach(([id, panel]) => { panel.hidden = id !== hubId; panel.classList.toggle("is-active", id === hubId); });  if (hubId === "office") renderPinboard(); if (hubId === "building") renderBuilding(); if (hubId === "lab") renderLab(); if (hubId === "interrogation") renderInterrogation(); }  // ========================================================= // Büro: Akte, PC, Pinnwand // ========================================================= function openDossier() { openModal( "Fallakte & Briefing", `${modalPreviewHtml("assets/scenes/akte_detail.jpg", "Fallakte Akte Null")}
       <p><strong>${escapeHtml(caseData.title)}</strong></p>
       <p class="muted">${escapeHtml(caseData.subtitle || "")}</p>
       <p>${escapeHtml(caseData.briefing || "")}</p>`,
      [{ label: "Schließen", variant: "btn--primary", onClick: (close) => close() }]
    );
  }

  function openPcTerminal() {
    const entries = Array.isArray(caseData.pc?.entries) ? caseData.pc.entries : [];
    const listHtml = entries.length
      ? entries
          .map(
            (e) =>
              `<div class="card"><strong>${escapeHtml(e.title)}</strong><p class="muted">${escapeHtml(e.content)}</p></div>`
          )
          .join("")
      : `<p class="muted">${escapeHtml(caseData.pc?.welcome \vert{}\vert{} "Keine Einträge vorhanden.")}</p>`;  openModal( "FBI-Terminal", `${modalPreviewHtml("assets/scenes/pc_terminal.jpg", "FBI-Terminal")}
       ${listHtml}`,
      [{ label: "Schließen", variant: "btn--primary", onClick: (close) => close() }]
    );
  }

  function addPinNote() {
    openModal(
      "Neue Notiz anpinnen",
      `<label class="muted" for="pin-title-input">Titel</label>
       <input id="pin-title-input" type="text" placeholder="z. B. Zutrittszeit prüfen" style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);" />
       <label class="muted" for="pin-body-input">Notiz</label>
       <textarea id="pin-body-input" rows="4" placeholder="Eigene Beobachtung oder Zuordnung..." style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);"></textarea>`,
      [
        { label: "Abbrechen", onClick: (close) => close() },
        {
          label: "Anpinnen",
          variant: "btn--primary",
          onClick: (close) => {
            const title = document.getElementById("pin-title-input")?.value.trim() || "Notiz";
            const body = document.getElementById("pin-body-input")?.value.trim() || "";
            state.pins.unshift({
              id: `pin_${Date.now()}`,
              title,
              body,
              createdAt: new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
            });
            saveState();
            renderPinboard();
            toast("Notiz angepinnt.");
            close();
          }
        }
      ]
    );
  }

  function renderPinboard() {
    if (!state.pins.length) {
      el.pinboardGrid.innerHTML = `<p class="empty-state">Noch keine Beweise oder Notizen angepinnt.</p>`;
      return;
    }

    el.pinboardGrid.innerHTML = state.pins
      .map(
        (pin) => `
          <article class="pin-card">
            <div class="pin-card__title">${escapeHtml(pin.title)}</div>
            <div class="pin-card__body">${escapeHtml(pin.body)}</div>
            <div class="pin-card__meta">
              <span>${escapeHtml(pin.createdAt || "")
