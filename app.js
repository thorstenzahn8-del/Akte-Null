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
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" onerror="this.closest('.stage-scene-banner').style.display='none'" />
      </div>
    `;
  }

  function modalPreviewHtml(src, alt) {
    return `<img class="modal-scene-preview" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" onerror="this.style.display='none'" />`;
  }

  // =========================================================
  // Modal-Steuerung
  // =========================================================
  function openModal(title, bodyHtml, footerButtons = []) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = bodyHtml;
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
              <span>${escapeHtml(pin.createdAt || "")}</span>
              <button type="button" class="btn btn--ghost" data-remove-pin="${escapeHtml(pin.id)}" style="min-height:32px;padding:0 10px;font-size:0.78rem;">Entfernen</button>
            </div>
          </article>
        `
      )
      .join("");

    el.pinboardGrid.querySelectorAll("[data-remove-pin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.removePin;
        state.pins = state.pins.filter((p) => p.id !== id);
        saveState();
        renderPinboard();
      });
    });
  }

  // =========================================================
  // Gebäude: Stockwerke, Räume, Hotspots, Lupe
  // =========================================================
  function ensureActiveRoom() {
    const floors = caseData.floors || [];
    if (!floors.length) return null;

    if (!state.activeFloorId || !floors.some((f) => f.id === state.activeFloorId)) {
      state.activeFloorId = floors[0].id;
    }
    const floor = floors.find((f) => f.id === state.activeFloorId);
    const roomIds = floor?.rooms || [];

    if (!state.activeRoomId || !roomIds.includes(state.activeRoomId)) {
      state.activeRoomId = roomIds[0] || null;
    }
    return caseData.rooms?.[state.activeRoomId] || null;
  }

  function renderBuilding() {
    const floors = caseData.floors || [];
    if (!floors.length) {
      el.floorBar.innerHTML = "";
      el.roomList.innerHTML = `<p class="empty-state">Noch keine Stockwerke in Kapitel 1 definiert.</p>`;
      el.sceneTitle.textContent = "Kein Raum verfügbar";
      el.hotspotLayer.innerHTML = "";
      return;
    }

    const activeRoom = ensureActiveRoom();

    el.floorBar.innerHTML = floors
      .map(
        (floor) => `
          <button type="button" class="floor-btn ${floor.id === state.activeFloorId ? "is-active" : ""}" data-floor="${escapeHtml(floor.id)}">
            ${escapeHtml(floor.label)}
          </button>
        `
      )
      .join("");

    el.floorBar.querySelectorAll("[data-floor]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeFloorId = btn.dataset.floor;
        const floor = floors.find((f) => f.id === state.activeFloorId);
        state.activeRoomId = floor?.rooms?.[0] || null;
        saveState();
        renderBuilding();
      });
    });

    const activeFloor = floors.find((f) => f.id === state.activeFloorId);
    const roomIds = activeFloor?.rooms || [];

    el.roomList.innerHTML = roomIds
      .map((roomId) => {
        const room = caseData.rooms?.[roomId];
        if (!room) return "";
        const unlocked = !room.unlockFlag || Boolean(state.flags[room.unlockFlag]);
        return `
          <button type="button" class="room-item ${roomId === state.activeRoomId ? "is-active" : ""}" data-room="${escapeHtml(roomId)}" ${unlocked ? "" : "disabled"}>
            <strong>${escapeHtml(room.name)}</strong>
            <span class="muted" style="font-size:0.78rem;">${unlocked ? "Zugang frei" : "Gesperrt"}</span>
          </button>
        `;
      })
      .join("");

    el.roomList.querySelectorAll("[data-room]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeRoomId = btn.dataset.room;
        saveState();
        renderBuilding();
      });
    });

    if (!activeRoom) return;

    el.sceneTitle.textContent = activeRoom.name;
    el.sceneCaption.textContent = activeRoom.description || "";

    if (activeRoom.image) {
      el.sceneImage.src = activeRoom.image;
      el.sceneImage.alt = activeRoom.name;
      el.sceneImage.hidden = false;
      el.scenePlaceholder.hidden = true;
      el.sceneImage.onerror = () => {
        el.sceneImage.hidden = true;
        el.scenePlaceholder.hidden = false;
      };
    } else {
      el.sceneImage.hidden = true;
      el.scenePlaceholder.hidden = false;
    }

    const hotspots = Array.isArray(activeRoom.hotspots) ? activeRoom.hotspots : [];
    el.hotspotLayer.innerHTML = hotspots
      .map(
        (hs, idx) => `
          <button type="button" class="hotspot" style="left:${Number(hs.x)}\%;top:${Number(hs.y)}%;" data-hs="${idx}" title="${escapeHtml(hs.label || "Spur")}">
            ${idx + 1}
          </button>
        `
      )
      .join("");

    el.hotspotLayer.querySelectorAll("[data-hs]").forEach((btn) => {
      btn.addEventListener("click", () => handleHotspot(hotspots[Number(btn.dataset.hs)]));
    });

    const summonable = activeRoom.summonableSuspectId;
    el.btnSummon.disabled = !summonable;
    el.btnSummon.onclick = () => {
      if (!summonable) return;
      if (!state.summonedSuspects.includes(summonable)) {
        state.summonedSuspects.push(summonable);
        saveState();
        toast("Person in den Verhörraum eingeladen.");
      } else {
        toast("Person ist bereits im Verhörraum.");
      }
      state.activeSuspectId = summonable;
      switchHub("interrogation");
    };
  }

  function handleHotspot(hs) {
    if (!hs) return;

    if (state.selectedItemId && hs.acceptsItemId === state.selectedItemId) {
      if (hs.unlockFlag) state.flags[hs.unlockFlag] = true;
      if (hs.givesItemId) addInventoryItem(hs.givesItemId);
      state.selectedItemId = null;
      saveState();
      renderInventory();
      renderBuilding();
      openModal(hs.label || "Aktion", `<p>${escapeHtml(hs.onUseText || "Erfolgreich angewendet.")}</p>`, [
        { label: "OK", variant: "btn--primary", onClick: (close) => close() }
      ]);
      return;
    }

    if (hs.givesItemId && !state.inventory.includes(hs.givesItemId)) {
      addInventoryItem(hs.givesItemId);
    }

    if (hs.pinTitle && !state.pins.some((p) => p.id === `auto_${hs.pinTitle}`)) { state.pins.unshift({ id: `auto_${hs.pinTitle}`,
        title: hs.pinTitle,
        body: hs.pinBody || hs.inspectText || "",
        createdAt: "Spur"
      });
      saveState();
    }

    const detail = state.loupeActive && hs.loupeText ? hs.loupeText : hs.inspectText || "Keine Besonderheiten.";
    openModal(hs.label || "Untersuchung", `<p>${escapeHtml(detail)}</p>`, [ { label: "Schließen", variant: "btn--primary", onClick: (close) => close() } ]); }  // ========================================================= // Labor-Rack (aktive Module + Bereitschaft/Inaktiv) // ========================================================= function renderLab() { const modules = caseData.labModules \vert{}\vert{} []; const banner = sceneBannerHtml("assets/scenes/labor_rack.jpg", "Forensik-Rack im Labor");  if (!modules.length) { el.labRack.innerHTML = `${banner}<p class="empty-state">Noch keine Labor-Module geladen.</p>`;
      return;
    }

    el.labRack.innerHTML =
      banner +
      modules
        .map((mod) => {
          const isActive = mod.status === "active";
          return `
            <article class="lab-module ${isActive ? "lab-module--active" : "lab-module--standby"}">
              <span class="status-pill ${isActive ? "status-pill--active" : "status-pill--standby"}">
                ${isActive ? "Aktiv" : "Bereitschaft"}
              </span>
              <h3>${escapeHtml(mod.name)}</h3>
              <p class="muted">${escapeHtml(mod.description || "")}</p>
              <button type="button" class="btn ${isActive ? "btn--secondary" : "btn--ghost"}" data-lab="${escapeHtml(mod.id)}">
                ${isActive ? "Modul öffnen" : "Status prüfen"}
              </button>
            </article>
          `;
        })
        .join("");

    el.labRack.querySelectorAll("[data-lab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mod = modules.find((m) => m.id === btn.dataset.lab);
        if (!mod) return;
        if (typeof mod.onOpen === "function") {
          mod.onOpen({ state, saveState, openModal, toast, addInventoryItem, renderInventory });
        } else {
          openModal(
            mod.name,
            `<p>${escapeHtml(mod.standbyNote || "
