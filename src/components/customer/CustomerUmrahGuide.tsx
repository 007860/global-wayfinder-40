// Slice 4: complete Umrah guidance (mockup v3 Flow 9). English screens,
// Arabic dua + transliteration + English meaning, Tawaf/Sa'i counters,
// checklist progress saved locally on the phone. General guidance only —
// where schools differ, the customer is told to confirm with a scholar.
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, MoonStar, Play, RotateCcw, Square, TriangleAlert } from "lucide-react";

interface Dua {
  title: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  when?: string;
}
interface GuideSection {
  id: string;
  title: string;
  intro: string;
  checklist: string[];
  duas?: Dua[];
  notes?: string[];
  counter?: "tawaf" | "sai";
}

const TALBIYAH: Dua = {
  title: "Talbiyah",
  arabic:
    "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ",
  transliteration:
    "Labbayk Allahumma Labbayk, Labbayka la sharika laka Labbayk. Innal-hamda wan-ni'mata laka wal-mulk, la sharika lak.",
  meaning:
    "Here I am, O Allah, here I am. You have no partner, here I am. All praise, blessing and sovereignty are Yours. You have no partner.",
  when: "Repeat often from the Miqat until you begin Tawaf. Men aloud, women quietly.",
};

const UMRAH_SECTIONS: GuideSection[] = [
  {
    id: "before-ihram",
    title: "1 · Before Ihram",
    intro: "Prepare before the Miqat so you enter Ihram calmly and correctly.",
    checklist: [
      "Trim nails and unwanted hair",
      "Ghusl (full bath), then wudu",
      "Men: two white ihram cloths. Women: modest dress, face uncovered",
      "Perfume on the body before ihram (not on the ihram cloth)",
      "Pray two rakah if time and place allow (not obligatory)",
    ],
    duas: [
      {
        title: "Niyyah (intention)",
        arabic: "لَبَّيْكَ اللَّهُمَّ عُمْرَةً",
        transliteration: "Labbayk Allahumma Umrah",
        meaning: "Here I am, O Allah, for Umrah.",
        when: "At or before the Miqat, intend Umrah in your heart and say this. If you fear being prevented, ask a scholar about the condition (ishtirat) before you travel.",
      },
    ],
    notes: ["Your Miqat depends on your route — your team will tell you before the flight."],
  },
  {
    id: "talbiyah",
    title: "2 · Talbiyah",
    intro: "The call of the pilgrim, repeated with love all the way to Makkah.",
    checklist: ["Talbiyah memorised or saved on the phone", "Repeat it often on the journey"],
    duas: [TALBIYAH],
  },
  {
    id: "ihram-rules",
    title: "Ihram Rules — Do Not",
    intro: "While in Ihram, these restrictions apply until Halq/Taqsir.",
    checklist: [
      "No perfume after entering ihram",
      "Do not cut hair or nails",
      "Men: no stitched clothing, no covering the head",
      "Women: no niqab or gloves in ihram (face uncovered; confirm details with a scholar)",
      "No hunting, no arguing or foul speech",
      "No marriage contract or intimacy",
    ],
    notes: [
      "Carry with you: passport copy, hotel card, phone, small bag, prayer mat, water bottle.",
      "If a restriction is broken by mistake, do not panic — ask a scholar about the expiation (fidyah).",
    ],
  },
  {
    id: "entering-makkah",
    title: "3 · Entering Makkah",
    intro: "Enter Masjid al-Haram with humility and gratitude.",
    checklist: [
      "Enter with the right foot",
      "Stop Talbiyah when you begin Tawaf",
      "At the first sight of the Kaaba, make dua from your heart",
      "Go straight to Tawaf if you are able; rest first if you are unwell",
    ],
    duas: [
      {
        title: "Dua for entering a masjid",
        arabic: "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ",
        transliteration: "Allahumma-ftah li abwaba rahmatik",
        meaning: "O Allah, open for me the doors of Your mercy.",
        when: "Say Bismillah, send blessings on the Prophet ﷺ, then this dua when entering.",
      },
    ],
    notes: [
      "There is no fixed, authenticated dua specifically for the first sight of the Kaaba — make your own sincere dua.",
    ],
  },
  {
    id: "tawaf",
    title: "4 · Tawaf — 7 Rounds",
    intro: "Seven rounds around the Kaaba, starting and ending at Hajr-e-Aswad (the Black Stone).",
    checklist: [
      "Start at Hajr-e-Aswad: point towards it, say Bismillah, Allahu Akbar",
      "Kaaba on your left, walk anti-clockwise",
      "Men: right shoulder uncovered (Idtiba) during Tawaf; brisk walking (Raml) in the first 3 rounds if able",
      "Make your own duas — no fixed words are required for each round",
      "Complete 7 full rounds — use the counter below",
    ],
    counter: "tawaf",
    duas: [
      {
        title: "Dua between Rukn-e-Yamani and Hajr-e-Aswad",
        arabic:
          "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
        transliteration:
          "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina adhaban-naar",
        meaning:
          "Our Lord, give us good in this world and good in the Hereafter, and shield us from the punishment of the Fire. (Qur'an 2:201)",
        when: "Between the Yemeni Corner and the Black Stone, in every round.",
      },
    ],
    notes: [
      "Do not push to kiss Hajr-e-Aswad — pointing towards it is enough.",
      "If wudu breaks during Tawaf, schools differ on what to do — confirm with a scholar you trust.",
    ],
  },
  {
    id: "after-tawaf",
    title: "After Tawaf — Maqam Ibrahim & Zamzam",
    intro: "Two rakah, then Zamzam with dua.",
    checklist: [
      "Pray 2 rakah behind Maqam Ibrahim if possible (Al-Kafirun, then Al-Ikhlas) — anywhere in the Haram if it is crowded",
      "Drink Zamzam and make dua",
      "Return to Hajr-e-Aswad and point towards it before Sa'i, if able",
    ],
    notes: ["Do not block walkways while praying — move to a prayer area."],
  },
  {
    id: "sai",
    title: "5 · Sa'i — Safa to Marwah",
    intro:
      "Seven trips between Safa and Marwah, remembering Sayyidah Hajar (may Allah be pleased with her).",
    checklist: [
      "Begin at Safa, face the Kaaba, raise hands, praise Allah and make dua",
      "Safa → Marwah = 1 trip; Marwah → Safa = 2; you finish at Marwah on 7",
      "Men walk briskly between the green lights; women walk normally",
      "Make dua at Safa and Marwah each time",
    ],
    counter: "sai",
    duas: [
      {
        title: "At the start of Sa'i",
        arabic:
          "إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ ۖ أَبْدَأُ بِمَا بَدَأَ اللَّهُ بِهِ",
        transliteration: "Innas-Safa wal-Marwata min sha'a'irillah. Abda'u bima bada'allahu bih.",
        meaning:
          "Indeed Safa and Marwah are among the symbols of Allah. I begin with what Allah began with. (Qur'an 2:158)",
      },
    ],
  },
  {
    id: "halq",
    title: "6 · Halq / Taqsir",
    intro: "Cutting the hair completes your Umrah and ends Ihram.",
    checklist: [
      "Men: shave the head (Halq — more reward) or shorten hair all over (Taqsir)",
      "Women: trim a fingertip length from the hair ends",
      "Ihram restrictions now end — Umrah complete, Alhamdulillah",
    ],
    notes: ["Use a licensed barber near the Haram; keep the receipt if your package includes it."],
  },
  {
    id: "madinah",
    title: "Madinah Guide",
    intro: "Masjid an-Nabawi and the blessed places of Madinah Munawwarah.",
    checklist: [
      "Pray in Masjid an-Nabawi — Rawdah visit is by Nusuk permit only",
      "Send salam upon the Prophet ﷺ with respect and quiet",
      "Jannat ul Baqi — dua for the deceased",
      "Masjid Quba — pray 2 rakah (reward like Umrah, as in the hadith, for one who makes wudu at home then prays there)",
      "Mount Uhud and Masjid Qiblatain as per your program",
    ],
    notes: [
      "Be gentle: no pushing, keep voices low, follow staff guidance and permit timings.",
      "Book the Rawdah permit in the Nusuk app as early as possible — slots fill quickly.",
    ],
  },
  {
    id: "mistakes",
    title: "Common Mistakes",
    intro: "Avoid these and your Umrah stays calm and focused.",
    checklist: [
      "Pushing to kiss Hajr-e-Aswad — pointing is enough",
      "Losing Tawaf/Sa'i count — use the app counter",
      "Perfume or cutting nails after ihram",
      "Praying in walkways and blocking others",
      "Forgetting hotel card / phone battery",
      "Missing the Miqat without Ihram — listen to the flight announcement",
    ],
  },
  {
    id: "daily-duas",
    title: "Daily Duas",
    intro: "Short, well-known duas for every day of your journey.",
    checklist: [
      "Morning and evening adhkar",
      "Dua before and after eating",
      "Duas for entering and leaving the masjid",
    ],
    duas: [
      {
        title: "Travel dua",
        arabic:
          "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَىٰ رَبِّنَا لَمُنقَلِبُونَ",
        transliteration:
          "Subhanalladhi sakhkhara lana hadha wa ma kunna lahu muqrineen, wa inna ila Rabbina la-munqaliboon.",
        meaning:
          "Glory be to the One who subjected this to us, and we could not have done it ourselves; and to our Lord we will return. (Qur'an 43:13–14)",
      },
      {
        title: "Before eating",
        arabic: "بِسْمِ اللَّهِ وَعَلَىٰ بَرَكَةِ اللَّهِ",
        transliteration: "Bismillahi wa ala barakatillah",
        meaning: "In the name of Allah, and upon the blessing of Allah.",
      },
      {
        title: "After eating",
        arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِينَ",
        transliteration: "Alhamdulillahilladhi at'amana wa saqana wa ja'alana muslimeen",
        meaning: "All praise is for Allah who fed us, gave us drink, and made us Muslims.",
      },
      {
        title: "Leaving the masjid",
        arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ",
        transliteration: "Allahumma inni as'aluka min fadlik",
        meaning: "O Allah, I ask You of Your bounty.",
      },
      {
        title: "Morning dua",
        arabic:
          "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ",
        transliteration:
          "Allahumma bika asbahna wa bika amsayna, wa bika nahya wa bika namoot, wa ilaykan-nushoor.",
        meaning:
          "O Allah, by You we enter the morning and by You we enter the evening; by You we live and by You we die, and to You is the resurrection.",
      },
    ],
  },
];

const STORAGE_KEY = "albahr-umrah-guide-v1";

interface GuideState {
  checked: Record<string, boolean>;
  tawaf: number;
  sai: number;
}

function loadState(): GuideState {
  try {
    if (typeof window === "undefined") return { checked: {}, tawaf: 0, sai: 0 };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuideState>;
      return {
        checked: parsed.checked ?? {},
        tawaf: Math.min(7, Math.max(0, parsed.tawaf ?? 0)),
        sai: Math.min(7, Math.max(0, parsed.sai ?? 0)),
      };
    }
  } catch {
    /* private mode — progress simply will not persist */
  }
  return { checked: {}, tawaf: 0, sai: 0 };
}

function DuaCard({ dua }: { dua: Dua }) {
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(
    () => () => {
      if (canSpeak) window.speechSynthesis.cancel();
    },
    [canSpeak],
  );

  function listen() {
    if (!canSpeak) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(dua.arabic);
    utterance.lang = "ar-SA";
    utterance.rate = 0.8;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className="capp-dua">
      <strong>{dua.title}</strong>
      <p className="capp-dua-arabic" dir="rtl" lang="ar">
        {dua.arabic}
      </p>
      <p className="capp-dua-translit">{dua.transliteration}</p>
      <p className="capp-note">{dua.meaning}</p>
      {dua.when ? <p className="capp-hint">{dua.when}</p> : null}
      {canSpeak ? (
        <button type="button" className="capp-btn-outline capp-btn-small" onClick={listen}>
          {speaking ? <Square size={14} /> : <Play size={14} />}
          {speaking ? "Stop" : "Listen & Repeat"}
        </button>
      ) : null}
    </div>
  );
}

function Counter({
  label,
  value,
  onChange,
  hint,
  unit = "Round",
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  hint: string;
  unit?: string;
}) {
  return (
    <div className="capp-counter" aria-label={label}>
      <strong>{label}</strong>
      <div className="capp-counter-dots" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <span key={n} className={n <= value ? "done" : n === value + 1 ? "now" : ""}>
            {n <= value ? <Check size={15} /> : n}
          </span>
        ))}
      </div>
      <p className="capp-hint">{value >= 7 ? "Complete — Alhamdulillah." : hint}</p>
      <div className="capp-doc-actions">
        <button
          type="button"
          className="capp-btn-primary capp-btn-small"
          disabled={value >= 7}
          onClick={() => onChange(Math.min(7, value + 1))}
        >
          {value >= 7 ? "7 of 7 Done" : `Tap After ${unit} ${value + 1}`}
        </button>
        <button
          type="button"
          className="capp-btn-outline capp-btn-small"
          disabled={value === 0}
          onClick={() => onChange(Math.max(0, value - 1))}
        >
          Undo
        </button>
        <button
          type="button"
          className="capp-btn-outline capp-btn-small"
          disabled={value === 0}
          onClick={() => onChange(0)}
        >
          <RotateCcw size={14} /> Reset
        </button>
      </div>
    </div>
  );
}

export function UmrahGuide() {
  const [state, setState] = useState<GuideState>(loadState);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const totalItems = useMemo(
    () => UMRAH_SECTIONS.reduce((sum, s) => sum + s.checklist.length, 0),
    [],
  );
  const doneItems = useMemo(
    () =>
      UMRAH_SECTIONS.reduce(
        (sum, s) => sum + s.checklist.filter((_, i) => state.checked[`${s.id}:${i}`]).length,
        0,
      ),
    [state.checked],
  );
  const sectionDone = (s: GuideSection) =>
    s.checklist.every((_, i) => state.checked[`${s.id}:${i}`]) &&
    (!s.counter || state[s.counter] >= 7);
  const doneSections = UMRAH_SECTIONS.filter(sectionDone).length;
  const open = UMRAH_SECTIONS.find((s) => s.id === openId) ?? null;
  const openIndex = open ? UMRAH_SECTIONS.indexOf(open) : -1;

  const toggle = (key: string) =>
    setState((prev) => ({ ...prev, checked: { ...prev.checked, [key]: !prev.checked[key] } }));

  return (
    <section className="capp-card capp-form" aria-label="Umrah guide">
      <div>
        <span className="capp-eyebrow">Umrah Guide</span>
        <h3 className="capp-h3">
          <MoonStar size={18} /> Your Umrah, step by step
        </h3>
        <p className="capp-note">
          Ihram → Tawaf → Sa'i → Halq/Taqsir. Tick each step as you complete it — progress is saved
          on this phone.
        </p>
      </div>
      <div
        className="capp-progress"
        role="progressbar"
        aria-valuenow={doneItems}
        aria-valuemin={0}
        aria-valuemax={totalItems}
        aria-label="Umrah guide progress"
      >
        <span style={{ width: `${totalItems ? (doneItems / totalItems) * 100 : 0}%` }} />
      </div>
      <p className="capp-hint">
        Progress: {doneSections} of {UMRAH_SECTIONS.length} sections · {doneItems} of {totalItems}{" "}
        steps ticked
      </p>
      <p className="capp-alert capp-alert-info">
        General guidance only. Where schools of thought differ, please confirm with a scholar you
        trust.
      </p>

      {!open ? (
        <div className="capp-form">
          <button
            type="button"
            className="capp-btn-primary"
            onClick={() =>
              setOpenId((UMRAH_SECTIONS.find((s) => !sectionDone(s)) ?? UMRAH_SECTIONS[0]).id)
            }
          >
            {doneSections === 0
              ? "Start: Before Ihram"
              : doneSections >= UMRAH_SECTIONS.length
                ? "Review the Guide Again"
                : "Continue Where You Left Off"}
          </button>
          {UMRAH_SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="capp-guide-row"
              onClick={() => setOpenId(s.id)}
            >
              <span>
                <strong>{s.title}</strong>
                <small>{s.intro}</small>
              </span>
              {sectionDone(s) ? (
                <span className="capp-chip capp-chip-green">Done</span>
              ) : (
                <span className="capp-chip capp-chip-gold">Open</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="capp-form">
          <button type="button" className="capp-back" onClick={() => setOpenId(null)}>
            <ChevronLeft size={18} /> Umrah Guide
          </button>
          <h3 className="capp-h3">{open.title}</h3>
          <p className="capp-note">{open.intro}</p>
          {open.checklist.map((item, i) => {
            const key = `${open.id}:${i}`;
            return (
              <label key={key} className="capp-check">
                <input
                  type="checkbox"
                  checked={!!state.checked[key]}
                  onChange={() => toggle(key)}
                />
                <span>{item}</span>
              </label>
            );
          })}
          {open.duas?.map((d) => (
            <DuaCard key={d.title} dua={d} />
          ))}
          {open.counter ? (
            <Counter
              unit={open.counter === "tawaf" ? "Round" : "Trip"}
              label={open.counter === "tawaf" ? "Tawaf round counter" : "Sa'i trip counter"}
              value={state[open.counter]}
              hint={
                open.counter === "tawaf"
                  ? "Tap after each round — never lose count."
                  : "Safa → Marwah = 1 · Ends at Marwah on 7."
              }
              onChange={(n) =>
                setState((prev) => ({ ...prev, [open.counter as "tawaf" | "sai"]: n }))
              }
            />
          ) : null}
          {open.notes?.map((n) => (
            <p key={n} className="capp-hint">
              <TriangleAlert size={14} /> {n}
            </p>
          ))}
          {open.id === "halq" && sectionDone(open) ? (
            <p className="capp-alert capp-alert-success">
              Umrah Mubarak! May Allah accept your Umrah and your duas.
            </p>
          ) : null}
          {open.id === "halq" ? (
            <button type="button" className="capp-btn-outline" onClick={() => setOpenId("madinah")}>
              See Madinah Guide
            </button>
          ) : null}
          {open.id === "mistakes" ? (
            <button
              type="button"
              className="capp-btn-outline"
              onClick={() => setOpenId("daily-duas")}
            >
              Open Daily Duas
            </button>
          ) : null}
          <div className="capp-doc-actions">
            {openIndex > 0 ? (
              <button
                type="button"
                className="capp-btn-outline capp-btn-small"
                onClick={() => setOpenId(UMRAH_SECTIONS[openIndex - 1].id)}
              >
                Previous
              </button>
            ) : null}
            {openIndex < UMRAH_SECTIONS.length - 1 ? (
              <button
                type="button"
                className="capp-btn-primary capp-btn-small"
                onClick={() => setOpenId(UMRAH_SECTIONS[openIndex + 1].id)}
              >
                Next: {UMRAH_SECTIONS[openIndex + 1].title}
              </button>
            ) : (
              <button
                type="button"
                className="capp-btn-primary capp-btn-small"
                onClick={() => setOpenId(null)}
              >
                Back to Guide Home
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
