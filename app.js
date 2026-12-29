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
    return (
      '<div class="stage-scene-banner" style="grid-column:1/-1;">' +
      '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '" loading="lazy" />' +
      "</div>"
    );
  }

  function modalPreviewHtml(src, alt) {
    return (
      '<img class="modal-scene-preview" src="' +
      escapeHtml(src) +
      '" alt="' +
      escapeHtml(alt) +
      '" loading="lazy" />'
    );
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
      button.className = "btn " + (btnCfg.variant || "btn--ghost");
      button.textContent = btnCfg.label;
      button.addEventListener("click", () => btnCfg.onClick?.(closeModal));
      el.modalFooter.appendChild(button);
    });

    el.modalBackdrop.hidden = false;
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
    el.modalBody.innerHTML = "";
    el.modalFooter.innerHTML = "";
  }

  // =========================================================
  // Hub-Navigation
  // =========================================================
  function switchHub(hubId) {
    if (!el.hubPanels[hubId]) return;
    state.activeHub = hubId;
    saveState();

    el.hubTabs.forEach((tab) => {
      const active = tab.dataset.hub === hubId;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    Object.entries(el.hubPanels).forEach(([id, panel]) => {
      panel.hidden = id !== hubId;
      panel.classList.toggle("is-active", id === hubId);
    });

    if (hubId === "office") renderPinboard();
    if (hubId === "building") renderBuilding();
    if (hubId === "lab") renderLab();
    if (hubId === "interrogation") renderInterrogation();
  }

  // =========================================================
  // Büro: Akte, PC, Pinnwand
  // =========================================================
  function openDossier() {
    openModal(
      "Fallakte & Briefing",
      modalPreviewHtml("assets/scenes/akte_detail.jpg", "Fallakte Akte Null") +
        "<p><strong>" + escapeHtml(caseData.title) + "</strong></p>" +
        '<p class="muted">' + escapeHtml(caseData.subtitle || "") + "</p>" +
        "<p>" + escapeHtml(caseData.briefing || "") + "</p>",
      [{ label: "Schließen", variant: "btn--primary", onClick: (close) => close() }]
    );
  }

  function openPcTerminal() {
    const entries = Array.isArray(caseData.pc?.entries) ? caseData.pc.entries : [];
    const listHtml = entries.length
      ? entries
          .map(
            (e) =>
              '<div class="card"><strong>' +
              escapeHtml(e.title) +
              '</strong><p class="muted">' +
              escapeHtml(e.content) +
              "</p></div>"
          )
          .join("")
      : '<p class="muted">' + escapeHtml(caseData.pc?.welcome || "Keine Einträge vorhanden.") + "</p>";

    openModal(
      "FBI-Terminal",
      modalPreviewHtml("assets/scenes/pc_terminal.jpg", "FBI-Terminal") + listHtml,
      [{ label: "Schließen", variant: "btn--primary", onClick: (close) => close() }]
    );
  }

  function addPinNote() {
    openModal(
      "Neue Notiz anpinnen",
      '<label class="muted" for="pin-title-input">Titel</label>' +
        '<input id="pin-title-input" type="text" placeholder="z. B. Zutrittszeit prüfen" style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);" />' +
        '<label class="muted" for="pin-body-input">Notiz</label>' +
        '<textarea id="pin-body-input" rows="4" placeholder="Eigene Beobachtung oder Zuordnung..." style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);"></textarea>',
      [
        { label: "Abbrechen", onClick: (close) => close() },
        {
          label: "Anpinnen",
          variant: "btn--primary",
          onClick: (close) => {
            const title = document.getElementById("pin-title-input")?.value.trim() || "Notiz";
            const body = document.getElementById("pin-body-input")?.value.trim() || "";
            state.pins.unshift({
              id: "pin_" + Date.now(),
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
      el.pinboardGrid.innerHTML = '<p class="empty-state">Noch keine Beweise oder Notizen angepinnt.</p>';
      return;
    }

    el.pinboardGrid.innerHTML = state.pins
      .map(
        (pin) =>
          '<article class="pin-card">' +
          '<div class="pin-card__title">' + escapeHtml(pin.title) + "</div>" +
          '<div class="pin-card__body">' + escapeHtml(pin.body) + "</div>" +
          '<div class="pin-card__meta"><span>' +
          escapeHtml(pin.createdAt || "") +
          '</span><button type="button" class="btn btn--ghost" data-remove-pin="' +
          escapeHtml(pin.id) +
          '" style="min-height:32px;padding:0 10px;font-size:0.78rem;">Entfernen</button></div>' +
          "</article>"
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
      el.roomList.innerHTML = '<p class="empty-state">Noch keine Stockwerke in Kapitel 1 definiert.</p>';
      el.sceneTitle.textContent = "Kein Raum verfügbar";
      el.hotspotLayer.innerHTML = "";
      return;
    }

    const activeRoom = ensureActiveRoom();

    el.floorBar.innerHTML = floors
      .map(
        (floor) =>
          '<button type="button" class="floor-btn ' +
          (floor.id === state.activeFloorId ? "is-active" : "") +
          '" data-floor="' +
          escapeHtml(floor.id) +
          '">' +
          escapeHtml(floor.label) +
          "</button>"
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
        return (
          '<button type="button" class="room-item ' +
          (roomId === state.activeRoomId ? "is-active" : "") +
          '" data-room="' +
          escapeHtml(roomId) +
          '" ' +
          (unlocked ? "" : "disabled") +
          "><strong>" +
          escapeHtml(room.name) +
          '</strong><span class="muted" style="font-size:0.78rem;">' +
          (unlocked ? "Zugang frei" : "Gesperrt") +
          "</span></button>"
        );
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
        (hs, idx) =>
          '<button type="button" class="hotspot" style="left:' +
          Number(hs.x) +
          "%;top:" +
          Number(hs.y) +
          '%;" data-hs="' +
          idx +
          '" title="' +
          escapeHtml(hs.label || "Spur") +
          '">' +
          (idx + 1) +
          "</button>"
      )
      .join("");

    el.hotspotLayer.querySelectorAll("[data-hs]").forEach((btn) => {
      btn.addEventListener("click", () => handleHotspot(hotspots[Number(btn.dataset.hs)]));
    });

    const summonable = activeRoom.summonableSuspectId;
    el.btnSummon.disabled = !summonable;
    el.btnSummon.textContent = summonable
      ? state.summonedSuspects.includes(summonable)
        ? "Im Verhörraum (öffnen)"
        : "In Verhörraum einladen"
      : "In Verhörraum einladen";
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
      openModal(hs.label || "Aktion", "<p>" + escapeHtml(hs.onUseText || "Erfolgreich angewendet.") + "</p>", [
        { label: "OK", variant: "btn--primary", onClick: (close) => close() }
      ]);
      return;
    }

    if (hs.givesItemId && !state.inventory.includes(hs.givesItemId)) {
      addInventoryItem(hs.givesItemId);
    }

    if (hs.pinTitle && !state.pins.some((p) => p.id === "auto_" + hs.pinTitle)) {
      state.pins.unshift({
        id: "auto_" + hs.pinTitle,
        title: hs.pinTitle,
        body: hs.pinBody || hs.inspectText || "",
        createdAt: "Spur"
      });
      saveState();
    }

    const detail = state.loupeActive && hs.loupeText ? hs.loupeText : hs.inspectText || "Keine Besonderheiten.";
    openModal(hs.label || "Untersuchung", "<p>" + escapeHtml(detail) + "</p>", [
      { label: "Schließen", variant: "btn--primary", onClick: (close) => close() }
    ]);
  }

  // =========================================================
  // Labor-Rack (aktive Module + Bereitschaft/Inaktiv)
  // =========================================================
  function renderLab() {
    const modules = caseData.labModules || [];
    const banner = sceneBannerHtml("assets/scenes/labor_rack.jpg", "Forensik-Rack im Labor");
    const selectedItemName = state.selectedItemId
      ? caseData.items?.[state.selectedItemId]?.name || state.selectedItemId
      : null;
    const selectionBar =
      '<div class="card" style="grid-column:1/-1;padding:12px 16px;">' +
      '<div class="card__row" style="align-items:center;">' +
      "<div><strong>Aktives Asservat im Dock:</strong> " +
      (selectedItemName
        ? "<code>" + escapeHtml(selectedItemName) + "</code>"
        : '<span class="muted">Keines ausgewählt – wähle unten ein Asservat an, um es an einer Station einzusetzen.</span>') +
      "</div>" +
      (state.selectedItemId
        ? '<button type="button" class="btn btn--ghost" id="btn-clear-lab-selection" style="min-height:36px;padding:0 12px;">Auswahl lösen</button>'
        : "") +
      "</div></div>";

    if (!modules.length) {
      el.labRack.innerHTML = banner + selectionBar + '<p class="empty-state">Noch keine Labor-Module geladen.</p>';
      bindFallbackImages(el.labRack);
      return;
    }

    el.labRack.innerHTML =
      banner +
      selectionBar +
      modules
        .map((mod) => {
          const isActive = mod.status === "active";
          const imgHtml = mod.image ? modalPreviewHtml(mod.image, mod.name) : "";
          return (
            '<article class="lab-module ' +
            (isActive ? "lab-module--active" : "lab-module--standby") +
            '"><span class="status-pill ' +
            (isActive ? "status-pill--active" : "status-pill--standby") +
            '">' +
            (isActive ? "Aktiv" : "Bereitschaft") +
            "</span>" +
            imgHtml +
            "<h3>" +
            escapeHtml(mod.name) +
            '</h3><p class="muted">' +
            escapeHtml(mod.description || "") +
            '</p><button type="button" class="btn ' +
            (isActive ? "btn--secondary" : "btn--ghost") +
            '" data-lab="' +
            escapeHtml(mod.id) +
            '">' +
            (isActive ? "Modul öffnen" : "Status prüfen") +
            "</button></article>"
          );
        })
        .join("");

    bindFallbackImages(el.labRack);

    document.getElementById("btn-clear-lab-selection")?.addEventListener("click", () => {
      state.selectedItemId = null;
      saveState();
      renderInventory();
      renderLab();
      toast("Auswahl aufgehoben.");
    });

    el.labRack.querySelectorAll("[data-lab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mod = modules.find((m) => m.id === btn.dataset.lab);
        if (!mod) return;
        const selectedItemId = state.selectedItemId || null;

        const openLabModal = (title, bodyHtml, footerButtons = []) => {
          const preview = mod.image ? modalPreviewHtml(mod.image, mod.name) : "";
          openModal(title, preview + bodyHtml, footerButtons);
        };

        if (typeof mod.onOpen === "function") {
          mod.onOpen({
            state,
            selectedItemId,
            saveState,
            openModal: openLabModal,
            toast,
            addInventoryItem,
            renderInventory
          });
        } else {
          openLabModal(
            mod.name,
            "<p>" +
              escapeHtml(mod.standbyNote || "Gerät ist kalibriert, wird in diesem Kapitel aber nicht benötigt.") +
              "</p>",
            [{ label: "Schließen", variant: "btn--primary", onClick: (close) => close() }]
          );
        }
      });
    });
  }

  // =========================================================
  // Verhörraum
  // =========================================================
  function renderInterrogation() {
    const summonedIds = state.summonedSuspects || [];
    const banner = sceneBannerHtml("assets/scenes/verhoerraum.jpg", "FBI-Verhörraum");

    if (!summonedIds.length) {
      el.suspectList.innerHTML = '<p class="empty-state">Noch niemand eingeladen.</p>';
      el.dialogueStage.innerHTML =
        banner + '<p class="empty-state">Lade Personen im Gebäude-Hub in den Verhörraum ein.</p>';
      bindFallbackImages(el.dialogueStage);
      return;
    }

    if (!state.activeSuspectId || !summonedIds.includes(state.activeSuspectId)) {
      state.activeSuspectId = summonedIds[0];
    }

    el.suspectList.innerHTML = summonedIds
      .map((id) => {
        const s = caseData.suspects?.[id];
        if (!s) return "";
        return (
          '<button type="button" class="room-item ' +
          (id === state.activeSuspectId ? "is-active" : "") +
          '" data-suspect="' +
          escapeHtml(id) +
          '"><strong>' +
          escapeHtml(s.name) +
          '</strong><span class="muted" style="font-size:0.78rem;">' +
          escapeHtml(s.role || "") +
          "</span></button>"
        );
      })
      .join("");

    el.suspectList.querySelectorAll("[data-suspect]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeSuspectId = btn.dataset.suspect;
        saveState();
        renderInterrogation();
      });
    });

    const suspect = caseData.suspects?.[state.activeSuspectId];
    if (!suspect) return;

    const history = state.dialogueHistory[state.activeSuspectId] || [
      { speaker: suspect.name, text: suspect.intro || "Ich stehe für Fragen zur Verfügung.", isPlayer: false }
    ];

    const choices = (suspect.questions || []).filter(
      (q) => !q.requiresFlag || Boolean(state.flags[q.requiresFlag])
    );

    el.dialogueStage.innerHTML =
      banner +
      "<div><h3>" +
      escapeHtml(suspect.name) +
      '</h3><p class="muted">' +
      escapeHtml(suspect.role || "") +
      '</p></div><div class="dialogue-log">' +
      history
        .map(
          (msg) =>
            '<div class="dialogue-bubble ' +
            (msg.isPlayer ? "dialogue-bubble--player" : "") +
            '"><strong>' +
            escapeHtml(msg.speaker) +
            ":</strong> " +
            escapeHtml(msg.text) +
            "</div>"
        )
        .join("") +
      '</div><div class="dialogue-choices">' +
      (choices.length
        ? choices
            .map(
              (q, idx) =>
                '<button type="button" class="btn btn--ghost" data-q="' +
                idx +
                '" style="justify-content:flex-start;text-align:left;">' +
                escapeHtml(q.prompt) +
                "</button>"
            )
            .join("")
        : '<p class="muted">Aktuell keine weiteren Fragen freigeschaltet.</p>') +
      "</div>";

    bindFallbackImages(el.dialogueStage);

    el.dialogueStage.querySelectorAll("[data-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = choices[Number(btn.dataset.q)];
        if (!q) return;
        const nextHistory = [...history];
        nextHistory.push({ speaker: "FBI", text: q.prompt, isPlayer: true });
        nextHistory.push({ speaker: suspect.name, text: q.answer, isPlayer: false });
        if (q.setsFlag) state.flags[q.setsFlag] = true;
        if (q.givesItemId) addInventoryItem(q.givesItemId);
        state.dialogueHistory[state.activeSuspectId] = nextHistory;
        saveState();
        renderInterrogation();
      });
    });
  }

  // =========================================================
  // Inventar & Kombination
  // =========================================================
  function addInventoryItem(itemId) {
    if (!itemId || state.inventory.includes(itemId)) return;
    state.inventory.push(itemId);
    saveState();
    renderInventory();
    const label = caseData.items?.[itemId]?.name || itemId;
    toast("Asservat gesichert: " + label);
  }

  function renderInventory() {
    if (!state.inventory.length) {
      el.inventoryStrip.innerHTML = '<span class="empty-state" style="padding:8px 0;">Keine Asservate im Inventar.</span>';
      el.inventoryHint.textContent = "Tippe ein Objekt zum Prüfen oder Kombinieren an.";
      return;
    }

    el.inventoryStrip.innerHTML = state.inventory
      .map((id) => {
        const item = caseData.items?.[id] || { name: id };
        const selected = id === state.selectedItemId;
        return (
          '<button type="button" class="inv-item ' +
          (selected ? "is-selected" : "") +
          '" data-inv="' +
          escapeHtml(id) +
          '"><span>' +
          escapeHtml(item.name) +
          "</span></button>"
        );
      })
      .join("");

    el.inventoryStrip.querySelectorAll("[data-inv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.inv;
        if (!state.selectedItemId) {
          state.selectedItemId = id;
          saveState();
          el.inventoryHint.textContent =
            "Ausgewählt: " +
            (caseData.items?.[id]?.name || id) +
            " – wähle eine Laborstation, einen Tatort-Hotspot oder ein zweites Objekt.";
          renderInventory();
          if (state.activeHub === "lab") renderLab();
          return;
        }
        if (state.selectedItemId === id) {
          state.selectedItemId = null;
          saveState();
          el.inventoryHint.textContent = "Auswahl aufgehoben.";
          renderInventory();
          if (state.activeHub === "lab") renderLab();
          return;
        }

        const combo = (caseData.combinations || []).find(
          (c) =>
            (c.a === state.selectedItemId && c.b === id) ||
            (c.a === id && c.b === state.selectedItemId)
        );

        if (combo) {
          state.inventory = state.inventory.filter((x) => x !== combo.a && x !== combo.b);
          if (combo.resultId) addInventoryItem(combo.resultId);
          toast(combo.message || "Objekte kombiniert.");
        } else {
          toast("Lässt sich nicht sinnvoll kombinieren.");
        }

        state.selectedItemId = null;
        el.inventoryHint.textContent = "Tippe ein Objekt zum Prüfen oder Kombinieren an.";
        saveState();
        renderInventory();
        if (state.activeHub === "lab") renderLab();
      });
    });
  }

  // =========================================================
  // Hinweise, Spielstand & PWA-Installation
  // =========================================================
  function openHints() {
    const hints = caseData.hints || [];
    const current = hints[Math.min(state.hintStep, Math.max(hints.length - 1, 0))] || "Keine Hinweise hinterlegt.";
    openModal(
      "Hinweissystem (Stufe " + Math.min(state.hintStep + 1, hints.length) + "/" + hints.length + ")",
      "<p>" + escapeHtml(current) + "</p>",
      [
        {
          label: "Nächster Hinweis",
          variant: "btn--secondary",
          onClick: () => {
            if (state.hintStep < hints.length - 1) {
              state.hintStep += 1;
              saveState();
            }
            openHints();
          }
        },
        { label: "Schließen", variant: "btn--primary", onClick: (close) => close() }
      ]
    );
  }

  function openSaveInfo() {
    const stamp = state.updatedAt ? new Date(state.updatedAt).toLocaleString("de-DE") : "Noch nicht gespeichert";
    openModal(
      "Spielstand (Lokal / PWA)",
      '<p class="muted">Letzte Speicherung: ' +
        escapeHtml(stamp) +
        '</p><p class="muted">Der Fortschritt liegt lokal im Browser/Tablet-Speicher (<code>localStorage</code>).</p>',
      [
        {
          label: "Neu starten (Reset)",
          variant: "btn--ghost",
          onClick: (close) => {
            localStorage.removeItem(STORAGE_KEY);
            state = structuredClone(DEFAULT_STATE);
            saveState();
            close();
            initRender();
            toast("Spielstand zurückgesetzt.");
          }
        },
        { label: "Schließen", variant: "btn--primary", onClick: (close) => close() }
      ]
    );
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    }
  }

  function bindEvents() {
    el.hubTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchHub(tab.dataset.hub));
    });

    el.btnDossier.addEventListener("click", openDossier);
    el.btnPc.addEventListener("click", openPcTerminal);
    el.btnAddNote.addEventListener("click", addPinNote);
    el.btnHints.addEventListener("click", openHints);
    el.btnSaveInfo.addEventListener("click", openSaveInfo);

    el.btnLoupe.addEventListener("click", () => {
      state.loupeActive = !state.loupeActive;
      el.btnLoupe.setAttribute("aria-pressed", String(state.loupeActive));
      saveState();
      toast(state.loupeActive ? "Lupe aktiviert." : "Lupe deaktiviert.");
    });

    el.modalClose.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      el.btnInstall.hidden = false;
    });

    el.btnInstall.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      el.btnInstall.hidden = true;
    });
  }

  function initRender() {
    el.statusLabel.textContent = caseData.subtitle || "Kapitel 1";
    el.btnLoupe.setAttribute("aria-pressed", String(state.loupeActive));
    renderInventory();
    switchHub(state.activeHub || "office");
  }

  bindEvents();
  registerServiceWorker();
  initRender();
})();
