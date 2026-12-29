/* =========================================================
   Akte Null – Der stille Server
   Kapitel 1: Falldaten (spoilerfrei gekapselt)
   ========================================================= */

window.CASE_01_DATA = {
  id: "case01",
  title: "Akte Null – Der stille Server",
  subtitle: "Kapitel 1 · Aethelgard Data Campus",
  briefing:
    "Während eines geplanten Wartungsfensters wurde ein abgeschotteter Server-Knoten stillgelegt, ohne dass der Hauptalarm auslöste. Untersuche das Gebäude, sichere Spuren, nutze das Forensik-Labor und lade Beteiligte bei Bedarf in den Verhörraum ein.",

  floors: [
    {
      id: "eg",
      label: "EG · Empfang & Verwaltung",
      rooms: ["lobby", "security_office"]
    },
    {
      id: "ug",
      label: "UG · Server & Technik",
      rooms: ["airlock", "server_aisle", "ups_room"]
    }
  ],

  rooms: {
    lobby: {
      name: "Hauptlobby & Drehkreuz",
      image: "assets/scenes/tatort_lobby.jpg",
      description: "Glasfront, Besuchertresen und elektronisches Drehkreuz. Auf dem Boden liegt ein kaum sichtbarer Abrieb.",
      summonableSuspectId: "weber",
      hotspots: [
        {
          x: 38,
          y: 74,
          label: "Bodenabrieb",
          inspectText: "Dunkler Schmierfilm direkt vor dem Drehkreuz.",
          loupeText: "Feine Partikel mit leicht metallischem Schimmer – kein normaler Straßenschmutz.",
          givesItemId: "sample_scuff",
          pinTitle: "Abrieb am Drehkreuz",
          pinBody: "Metallisch schimmernder Abrieb vor dem Leser im EG."
        },
        {
          x: 68,
          y: 52,
          label: "Besucher-Log",
          inspectText: "Ausgedruckte Tagesliste am Tresen. Zwei Einträge wurden nachträglich korrigiert.",
          loupeText: "Kugelschreiber-Druckstellen deuten auf eine gestrichene Uhrzeit hin.",
          pinTitle: "Korrigierte Besucherliste",
          pinBody: "Nachträgliche Eintragungen am Empfangstresen."
        }
      ]
    },

    security_office: {
      name: "Wach- & Leitstelle",
      image: "assets/scenes/leitstelle.jpg",
      description: "Monitore, Schichtpläne und ein Kartenleser für den Lastenaufzug ins UG.",
      summonableSuspectId: "keller",
      hotspots: [
        {
          x: 28,
          y: 62,
          label: "Schichtplan",
          inspectText: "Spätschicht-Besetzung weicht vom regulären Rotationsplan ab.",
          loupeText: "Ein Tauschvermerk trägt kein Kürzel des Schichtleiters.",
          pinTitle: "Schichtplan-Abweichung",
          pinBody: "Unbestätigter Schichttausch vor dem Ausfall."
        },
        {
          x: 74,
          y: 58,
          label: "Service-Badge",
          inspectText: "Ein vergessener Ausweisrohling neben dem Drucker.",
          loupeText: "Chip-Kontakte zeigen leichte Kratzer von einem Programmiergerät.",
          givesItemId: "service_badge_blank",
          pinTitle: "Ausweisrohling",
          pinBody: "In der Leitstelle sichergestellt."
        }
      ]
    },

    airlock: {
      name: "Zugangsschleuse UG",
      image: "assets/scenes/zugangsschleuse_ug.jpg",
      description: "Stahltür zum Kaltgang. Das Statuslicht flackert bernsteinfarben.",
      hotspots: [
        {
          x: 52,
          y: 50,
          label: "Kartenleser",
          acceptsItemId: "service_badge_blank",
          onUseText: "Der Rohling lässt sich nicht direkt nutzen – im Labor muss zuerst die Signatur geprüft werden.",
          inspectText: "Leser meldet: 'Manuelle Überbrückung aktiv'.",
          loupeText: "Feiner Haarriss am Gehäuse, als hätte jemand ein flaches Werkzeug angesetzt."
        }
      ]
    },

    server_aisle: {
      name: "Serverraum · Kaltgang",
      image: "assets/scenes/tatort_server.jpg",
      description: "Reihenweise Racks im Dämmerlicht. Rack 04 zeigt keinen Netzwerk-Traffic, läuft aber auf Notstrom.",
      summonableSuspectId: "lindner",
      hotspots: [
        {
          x: 46,
          y: 54,
          label: "Rack 04 · Patchfeld",
          inspectText: "Ein Glasfaser-Port ist sauber ausgesteckt; die Staubkappe fehlt.",
          loupeText: "An der Verriegelung haftet eine winzige, hellblaue Faser.",
          givesItemId: "fiber_trace",
          pinTitle: "Rack 04 Patchfeld",
          pinBody: "Glasfaser getrennt, helle Faser gesichert."
        },
        {
          x: 65,
          y: 72,
          label: "USB-Port-Blende",
          inspectText: "Die Blende sitzt schief.",
          loupeText: "Keine Kratzer am Metall – eher ein passendes Wartungskabel."
        }
      ]
    },

    ups_room: {
      name: "USV- & Technikraum",
      image: "assets/scenes/usv_technikraum.jpg",
      description: "Batteriebänke und Trennschalter. Hier riecht es schwach nach Ozon.",
      hotspots: [
        {
          x: 35,
          y: 60,
          label: "Wartungs-Tablet",
          inspectText: "Bildschirm ist gesperrt, aber das Log-Fenster im Hintergrund ist noch sichtbar.",
          loupeText: "Letzter Sync-Versuch erfolgte kurz vor dem Ausfall."
        }
      ]
    }
  },

  items: {
    sample_scuff: {
      name: "Probe: Bodenabrieb",
      description: "Asservat aus der Lobby. Im Labor analysierbar."
    },
    service_badge_blank: {
      name: "Ausweisrohling",
      description: "Aus der Wachstelle. Signatur und Kontakte prüfen."
    },
    fiber_trace: {
      name: "Faserprobe Rack 04",
      description: "Hellblaue Faser vom Patchfeld."
    }
  },

  combinations: [],

  labModules: [
    {
      id: "microscopy",
      name: "Mikroskopie & Materialabgleich",
      image: "assets/scenes/labor_mikroskopie.jpg",
      status: "active",
      description: "Vergleicht Fasern, Partikel und Oberflächenrückstände aus dem Gebäude.",
      onOpen({ state, openModal }) {
        const hasScuff = state.inventory.includes("sample_scuff");
        const hasFiber = state.inventory.includes("fiber_trace");
        const lines = [
          hasScuff
            ? "Bodenabrieb: Nicht-leitende Graphit-Silikat-Mischung (typisch für Rollen/Schienen, kein Schuhwerk)."
            : "Bodenabrieb: Noch nicht im Inventar.",
          hasFiber
            ? "Faserprobe Rack 04: Synthetisches Gewebe mit UV-Kennzeichnung (interne Charge)."
            : "Faserprobe Rack 04: Noch nicht im Inventar."
        ];
        openModal(
          "Mikroskopie & Materialabgleich",
          lines.map((l) => `<p>${l}</p>`).join(""),
          [{ label: "Schließen", variant: "btn--primary", onClick: (c) => c() }]
        );
      }
    },
    {
      id: "badge_forensics",
      name: "RFID / Badge-Forensik",
      image: "assets/scenes/labor_rfid.jpg",
      status: "active",
      description: "Prüft Ausweisrohlinge, Programmier-Spuren und Zeitstempel.",
      onOpen({ state, openModal }) {
        const hasBadge = state.inventory.includes("service_badge_blank");
        openModal(
          "RFID / Badge-Forensik",
          `<p>${
            hasBadge
              ? "Ausweisrohling erkannt: Firmware-Stand aktuell, keine klonbare Master-ID gespeichert."
              : "Lege zuerst einen Ausweisrohling im Inventar ab."
          }</p>`,
          [{ label: "Schließen", variant: "btn--primary", onClick: (c) => c() }]
        );
      }
    },
    {
      id: "ballistics",
      name: "Ballistik-Vergleichsbank",
      image: "assets/scenes/labor_ballistik.jpg",
      status: "active",
      description: "Projektil- und Hülsenanalyse.",
      onOpen({ openModal }) {
        openModal(
          "Ballistik-Vergleichsbank",
          "<p>Station ist einsatzbereit. Aktuell liegen keine Schusswaffen-Asservate im Inventar vor.</p>",
          [{ label: "Schließen", variant: "btn--primary", onClick: (c) => c() }]
        );
      }
    },
    {
      id: "toxicology",
      name: "Toxikologie & GC/MS",
      image: "assets/scenes/labor_toxikologie.jpg",
      status: "active",
      description: "Flüssigkeits- und Rückstands-Chromatographie.",
      onOpen({ openModal }) {
        openModal(
          "Toxikologie & GC/MS",
          "<p>Station ist kalibriert und einsatzbereit. Aktuell keine flüssigen Proben zur Trennung im Inventar.</p>",
          [{ label: "Schließen", variant: "btn--primary", onClick: (c) => c() }]
        );
      }
    },
    {
      id: "dna_serology",
      name: "DNA & Serologie",
      image: "assets/scenes/labor_dna.jpg",
      status: "active",
      description: "Kapillarelektrophorese und Spuren-Profilierung.",
      onOpen({ openModal }) {
        openModal(
          "DNA & Serologie",
          "<p>Station ist einsatzbereit. Noch kein biologisches Profil für den Abgleich im Inventar.</p>",
          [{ label: "Schließen", variant: "btn--primary", onClick: (c) => c() }]
        );
      }
    },
    {
      id: "audio_dsp",
      name: "Audio- & Funk-DSP",
      image: "assets/scenes/labor_audio.jpg",
      status: "active",
      description: "Sprachfilterung und Spektrogramm-Analyse.",
      onOpen({ openModal }) {
        openModal(
          "Audio- & Funk-DSP",
          "<p>Station ist einsatzbereit. Aktuell keine Audio- oder Funkmitschnitte im Fallordner.</p>",
          [{ label: "Schließen", variant: "btn--primary", onClick: (c) => c() }]
        );
      }
    }
  ],

  suspects: {
    weber: {
      name: "Maren Weber",
      role: "Empfang & Besuchermanagement",
      intro: "Ich habe nur die Abendübergabe gemacht. Was genau soll an dem Server nicht stimmen?",
      questions: [
        {
          prompt: "Warum wurden Einträge auf der Besucherliste gestrichen?",
          answer: "Ein Kurier kam früher als angekündigt. Ich wollte das Chaos im Buch glattziehen."
        },
        {
          prompt: "Haben Sie den Abrieb am Drehkreuz bemerkt?",
          answer: "Nein, bei dem Gegenlicht schaue ich selten auf den Boden."
        }
      ]
    },
    keller: {
      name: "Tobias Keller",
      role: "Leiter Werkschutz",
      intro: "Wenn das System sauber läuft, brauchen wir keinen FBI-Einsatz. Was liegt an?",
      questions: [
        {
          prompt: "Wer hat den Schichttausch im UG genehmigt?",
          answer: "Das muss über den Dienstplan gelaufen sein – ich war kurz im Techniktrakt."
        }
      ]
    },
    lindner: {
      name: "Dr. Katja Lindner",
      role: "Infrastruktur & Wartung",
      intro: "Rack 04 sollte heute eigentlich gar nicht angefasst werden.",
      questions: [
        {
          prompt: "Wem gehört das Wartungs-Tablet aus dem USV-Raum?",
          answer: "Drei Personen im Team haben Zugriff auf die Geräte-Pools. Mehr sage ich ohne Protokoll nicht."
        }
      ]
    }
  },

  pc: {
    welcome: "FBI-Terminal verbunden.",
    entries: [
      {
        title: "Einsatzbefehl #01",
        content: "Priorität: Keine Datenleitungen vorschnell kappen; physische Zugänge dokumentieren."
      },
      {
        title: "Netzwerk-Kurzbericht",
        content: "Rack 04 meldete 02:14 UTC Paketverlust, USV-Last blieb stabil."
      }
    ]
  },

  hints: [
    "Starte im Gebäude-Hub: Prüfe Lobby und Leitstelle auf erste Spuren und Asservate.",
    "Nutze die Lupe (oben rechts in der Szene) für feinere Details und bringe Proben ins Labor.",
    "Lade Personen mit einem Klick auf 'In Verhörraum einladen' für vertiefte Fragen ein."
  ]
};
