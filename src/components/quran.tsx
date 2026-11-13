"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Bookmark, ChevronLeft, ChevronRight, FilePenLine, Headphones, Pause, Play, Repeat, Search, SkipForward, X } from "lucide-react";
import { getAyahAudio, getReading, getSurahs, getTafsir } from "@/lib/api";
import type { Surah, Verse } from "@/lib/models";
import { useLibrary } from "./library-provider";
import NoteEditor from "./notes";
import { useQuranNavigation } from "./quran-navigation";

const learningTools = [
  { id: "listen", label: "Listen" },
  { id: "study", label: "Reflect" },
  { id: "bookmark", label: "Saved" },
] as const;
type LearningTool = typeof learningTools[number]["id"];

export default function Quran({ initialAyah }: { initialAyah?: string }) {
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [kind, setKind] = useState<"surah" | "juz">("surah");
  const [number, setNumber] = useState(initialAyah ? Number(initialAyah.split(":")[0]) : 1);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [query, setQuery] = useState("");
  const [translation, setTranslation] = useState("sahih_international");
  const [showTranslation, setShowTranslation] = useState(true);
  const [showTransliteration, setShowTransliteration] = useState(true);
  const [urduScript, setUrduScript] = useState(false);
  const [loading, setLoading] = useState(true);
  const [indexError, setIndexError] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [note, setNote] = useState<string>();
  const [tafsir, setTafsir] = useState<{ key: string; text: string; name: string }>();
  const [tafsirLoading, setTafsirLoading] = useState<string>();
  const [active, setActive] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState(1);
  const { browseOpen, setBrowseOpen, toolsOpen, setToolsOpen, panel } = useQuranNavigation();
  const [browseMode, setBrowseMode] = useState<"surah" | "juz" | "verse">("surah");
  const [tool, setTool] = useState<LearningTool>("listen");
  const [referenceInput, setReferenceInput] = useState("");
  const [referenceError, setReferenceError] = useState("");
  const [targetAyah, setTargetAyah] = useState<string | undefined>(initialAyah);
  const [fontSize, setFontSize] = useState(16);
  const [layoutMode, setLayoutMode] = useState<"arabic-only" | "with-translation">("with-translation");
  const audio = useRef<HTMLAudioElement>(null);
  const playbackRequest = useRef(0);
  const { library, toggleAyat, ready } = useLibrary();
  useEffect(() => {
    const controller = new AbortController();
    setIndexError("");
    getSurahs(controller.signal).then((data) => setSurahs(data.surahs)).catch((error: unknown) => {
      if (!controller.signal.aborted) setIndexError(error instanceof Error ? error.message : "Could not load the index.");
    });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    const controller = new AbortController();
    playbackRequest.current++;
    audio.current?.pause();
    audio.current?.removeAttribute("src");
    audio.current?.load();
    setActive(null); setPlaying(false); setAudioLoading(false); setVerses([]); setLoading(true); setError(""); setTafsir(undefined);
    getReading(kind, number, controller.signal).then(({ verses }) => {
      setVerses(verses);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load this reading.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); playbackRequest.current++; audio.current?.pause(); };
  }, [kind, number, retry]);
  useEffect(() => {
    if (loading || !targetAyah || !verses.some((verse) => verse.verse_key === targetAyah)) return;
    document.getElementById(`ayah-${targetAyah}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setTargetAyah(undefined);
  }, [verses, loading, targetAyah]);
  async function play(index: number) {
    const verse = verses[index];
    if (!verse || !audio.current) return;
    const request = ++playbackRequest.current;
    audio.current.pause();
    audio.current.removeAttribute("src");
    audio.current.load();
    setActive(index);
    setAudioLoading(true);
    setError("");
    try {
      const url = verse.audio?.ayah_audio || await getAyahAudio(verse.verse_key);
      if (request !== playbackRequest.current) return;
      if (!url) throw new Error("No audio was returned for this ayah.");
      audio.current.src = url;
      audio.current.playbackRate = audioSpeed;
      await audio.current.play();
    } catch (error) {
      if (request === playbackRequest.current) {
        setPlaying(false); setError(error instanceof Error ? `Audio: ${error.message}` : "Audio could not be played.");
      }
    } finally {
      if (request === playbackRequest.current) setAudioLoading(false);
    }
  }
  async function togglePlayback() {
    if (playing) { audio.current?.pause(); return; }
    if (active === null) { await play(0); return; }
    try { await audio.current?.play(); } catch { setError("Audio playback failed. Try playing this ayah again."); }
  }
  async function openTafsir(key: string) {
    setTafsirLoading(key);
    try {
      const data = await getTafsir(key);
      setTafsir({ key, ...data.tafsir });
    } catch (error) { setError(error instanceof Error ? error.message : "Tafsir could not be loaded."); }
    finally { setTafsirLoading(undefined); }
  }
  function navigateToVerse(reference: string) {
    const match = /^(\d{1,3}):(\d{1,3})$/.exec(reference.trim());
    const surah = match && surahs.find((item) => item.number === Number(match[1]));
    if (!match || !surah || Number(match[2]) < 1 || Number(match[2]) > surah.verses_count) {
      setReferenceError("Enter a valid Surah:Verse reference, for example 2:255.");
      return;
    }
    setReferenceError("");
    setKind("surah");
    setNumber(surah.number);
    setTargetAyah(`${surah.number}:${Number(match[2])}`);
    if (window.matchMedia("(max-width: 1200px)").matches) {
      setBrowseOpen(false);
      setToolsOpen(false);
    }
  }
  const currentSurah = surahs.find((surah) => surah.number === number);
  const options = browseMode === "surah" ? surahs.filter((surah) => `${surah.number} ${surah.name_english} ${surah.name_translation} ${surah.name_arabic}`.toLowerCase().includes(query.toLowerCase())) :
    Array.from({ length: 30 }, (_, index) => index + 1).filter((value) => `juz ${value}`.includes(query.toLowerCase()));
  return <>
    {/* Compact Header with Breadcrumbs */}
    <div className="page-heading quran-heading">
      <div>
        <span className="eyebrow">{kind === "surah" ? `${currentSurah?.revelation_place || "QURAN"}` : "A DAILY PORTION"}</span>
        <h1>{kind === "juz" ? `Juz ${number}` : currentSurah?.name_english || `Surah ${number}`}</h1>
      </div>
    </div>

    {/* Three-Pane Vertical Navigation Layout */}
    <div className={`quran-layout${browseOpen ? "" : " index-collapsed"}${toolsOpen ? "" : " settings-collapsed"}`}>

      {/* Pane 2: Content Index (collapsible) */}
      <aside id="quran-index" className="quran-index" hidden={!browseOpen} aria-label="Browse Quran">
        <div className="between"><strong>Browse</strong><button className="icon-button" aria-label="Close browse" onClick={() => setBrowseOpen(false)}><X size={18} /></button></div>
        <div className="segmented">
          {(["surah", "juz", "verse"] as const).map((mode) => <button key={mode} className={browseMode === mode ? "selected" : ""} aria-pressed={browseMode === mode} onClick={() => { setBrowseMode(mode); setQuery(""); setReferenceError(""); }}>{mode === "surah" ? "Surah" : mode === "juz" ? "Juz" : "Verse"}</button>)}
        </div>
        {indexError && <p className="notice" role="alert">{indexError} <button onClick={() => setRetry(retry + 1)}>Retry</button></p>}
        {browseMode === "verse" ? <form className="settings-content" onSubmit={(event) => { event.preventDefault(); navigateToVerse(referenceInput); }}>
          <label htmlFor="verse-reference">Go to verse</label>
          <input id="verse-reference" className="search-field" placeholder="Surah:Verse (e.g. 2:255)" value={referenceInput} onChange={(event) => setReferenceInput(event.target.value)} />
          <button className="button secondary" disabled={!surahs.length}>Go to verse</button>
          {referenceError && <p className="notice" role="alert">{referenceError}</p>}
        </form> : <>
        <div className="search-field">
          <Search size={16} />
          <input placeholder={`Search ${browseMode}s…`} aria-label={`Search ${browseMode} index`} value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="index-list">
          {!indexError && browseMode === "surah" && !surahs.length && <p className="muted">Loading surah index…</p>}
          {options.map((option) => {
            const value = typeof option === "number" ? option : option.number;
            return <button key={value} className={`index-row ${browseMode === kind && value === number ? "selected" : ""}`} onClick={() => { setKind(browseMode); setNumber(value); if (window.matchMedia("(max-width: 1200px)").matches) setBrowseOpen(false); }} aria-current={browseMode === kind && value === number ? "true" : undefined}>
                <span className="surah-number">{value}</span><span><strong>{typeof option === "number" ? `Juz ${value}` : option.name_english}</strong><small>{typeof option === "number" ? "Daily reading" : `${option.name_translation} · ${option.verses_count} ayats`}</small></span>
                {typeof option !== "number" && <span className="arabic" lang="ar">{option.name_arabic}</span>}
            </button>;
          })}
          {!options.length && (surahs.length > 0 || browseMode === "juz") && <p className="empty small">No matches found.</p>}
        </div>
        </>}
      </aside>

      {/* Pane 3: Contextual Tools & Settings (collapsible) */}
      <aside id="quran-settings" className="quran-settings-pane" hidden={!toolsOpen} aria-label={panel === "learn" ? "Learning tools" : "Reading settings"}>
        <div className="between">
          <strong>{panel === "learn" ? "Learn" : "Settings"}</strong>
          <button className="icon-button" aria-label="Close reading tools" onClick={() => setToolsOpen(false)}><X size={18} /></button>
        </div>
        {panel === "learn" && <div className="learning-navigation" role="group" aria-label="Learning activities">
          {learningTools.map(({ id, label }) => <button key={id} className={tool === id ? "selected" : ""} aria-pressed={tool === id} onClick={() => { setTool(id); setReferenceError(""); }}>{label}</button>)}
        </div>}
        {panel === "settings" && <>
        <div className="settings-section-title">Display</div>
        <div className="settings-content">
          <div className="settings-row">
            <label><input type="checkbox" checked={showTranslation} onChange={(e) => setShowTranslation(e.target.checked)} /> Translation</label>
          </div>
          <div className="settings-row">
            <label><input type="checkbox" checked={showTransliteration} onChange={(e) => setShowTransliteration(e.target.checked)} /> Transliteration</label>
          </div>
          <div className="settings-row">
            <label><input type="checkbox" checked={urduScript} onChange={(e) => setUrduScript(e.target.checked)} /> Urdu Script</label>
          </div>
        </div>

        <div className="settings-section-title">Language</div>
        <div className="settings-content">
          <select aria-label="Translation language" value={translation} onChange={(e) => setTranslation(e.target.value)} className="translation-select">
            <option value="sahih_international">Sahih International</option>
            <option value="pickthall">Pickthall</option>
            <option value="yusuf_ali">Yusuf Ali</option>
            <option value="urdu">Urdu</option>
            <option value="french">French</option>
            <option value="indonesian">Indonesian</option>
            <option value="turkish">Turkish</option>
          </select>
        </div>

        <div className="settings-content">
          <label htmlFor="reading-font-size">Font size: {fontSize}px</label>
          <input id="reading-font-size" type="range" min="12" max="28" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
          <label htmlFor="reading-layout">Layout</label>
          <select id="reading-layout" value={layoutMode} onChange={(event) => setLayoutMode(event.target.value === "arabic-only" ? "arabic-only" : "with-translation")}>
            <option value="with-translation">With translation</option>
            <option value="arabic-only">Arabic only</option>
          </select>
        </div>
        </>}
        {(panel === "settings" || tool === "listen") && <div className="settings-content">
          <div className="settings-section-title">Audio</div>
          <p className="info-text">Reciter: Mishary Rashid Alafasy. Other reciters are not currently supported in this app.</p>
          <label htmlFor="tool-playback-speed">Playback speed</label>
          <select id="tool-playback-speed" value={audioSpeed} onChange={(event) => { const speed = Number(event.target.value); setAudioSpeed(speed); if (audio.current) audio.current.playbackRate = speed; }}>
            {[0.75, 1, 1.25, 1.5].map((speed) => <option key={speed} value={speed}>{speed}x</option>)}
          </select>
          {panel === "learn" && <button className="button secondary" disabled={!verses.length || audioLoading} onClick={() => void togglePlayback()}>{playing ? <Pause size={16} /> : <Play size={16} />}{playing ? "Pause" : "Play recitation"}</button>}
          <label><input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} /> Repeat current ayah</label>
        </div>}
        {panel === "learn" && tool === "study" && <div className="settings-content">
          <p className="info-text">Study a verse&apos;s translation, read its tafsir, or write a reflection. Display and language preferences are in Settings.</p>
          {loading && <p role="status">Loading verses...</p>}
          {verses.map((verse) => <div key={verse.verse_key} className="reflection-row">
            <strong>{verse.verse_key}</strong>
            <p className="study-translation" lang={translation === "urdu" ? "ur" : undefined} dir={translation === "urdu" ? "rtl" : undefined}>{verse.translations[translation] || "This translation is unavailable for this ayah."}</p>
            <button className="text-button" disabled={!!tafsirLoading} onClick={() => { setTargetAyah(verse.verse_key); void openTafsir(verse.verse_key); }}>{tafsirLoading === verse.verse_key ? "Loading..." : "Read tafsir"}</button>
            <button className="text-button" disabled={!ready} onClick={() => setNote(verse.verse_key)}>{library.notes[verse.verse_key] ? "Edit note" : "Write note"}</button>
          </div>)}
        </div>}
        {panel === "learn" && tool === "bookmark" && <div className="settings-content">
          {!ready ? <p role="status">Loading saved verses...</p> : !library.ayats.length ? <p className="info-text">No saved verses yet. Bookmark a verse in the reader to add it here.</p> : library.ayats.map((key) => <button className="index-row" key={key} onClick={() => navigateToVerse(key)}><Bookmark size={16} />{key}</button>)}
          {referenceError && <p className="notice" role="alert">{referenceError}</p>}
        </div>}
      </aside>

      {/* Main Reading Area */}
      <section className="reader">
        <header className="reader-heading">
          <div className="heading-top">
            <div className="heading-title">
              <span className="eyebrow">{kind === "surah" ? `${verses.length} AYATS` : "DAILY PORTION"}</span>
              <h2>{kind === "juz" ? `Juz ${number}` : currentSurah?.name_english || `Surah ${number}`}</h2>
              {kind === "surah" && <span lang="ar" className="arabic reader-arabic">{currentSurah?.name_arabic}</span>}
            </div>
          </div>
        </header>
        
        <div className="reading-content">
          {error && <div className="notice" role="alert">{error} <button onClick={() => setRetry(retry + 1)}>Retry</button></div>}
          {loading && <div className="loading panel" role="status"><BookOpen size={28} /><p>Opening your reading…</p></div>}
          {verses.map((verse, index) => <article id={`ayah-${verse.verse_key}`} className={`ayah-card panel ${active === index ? "is-playing" : ""} ${urduScript ? "urdu-script" : ""}`} key={verse.verse_key}>
            <div className="between"><span className="ayah-reference">{verse.verse_key}</span><div className="ayah-actions">
              <button className="icon-button" aria-label={`Play ayah ${verse.verse_key}`} onClick={() => { if (active === index && playing) audio.current?.pause(); else void play(index); }}>{active === index && playing ? <Pause size={17} /> : <Play size={17} />}</button>
              <button className={`icon-button ${library.ayats.includes(verse.verse_key) ? "is-saved" : ""}`} disabled={!ready} aria-pressed={library.ayats.includes(verse.verse_key)} aria-label={`Bookmark ayah ${verse.verse_key}`} onClick={() => toggleAyat(verse.verse_key)}><Bookmark size={17} fill={library.ayats.includes(verse.verse_key) ? "currentColor" : "none"} /></button>
            </div></div>
            <p className="arabic ayah-text" style={{ fontSize: `${fontSize * 2}px` }} dir="rtl" lang={urduScript ? "ur" : "ar"}>{verse.arabic}</p>
            {layoutMode !== "arabic-only" && showTransliteration && <p className="transliteration" style={{ fontSize: `${fontSize * 0.75}px` }}>{verse.transliteration}</p>}
            {layoutMode !== "arabic-only" && showTranslation && <p className="translation" style={{ fontSize: `${fontSize * 0.875}px` }} lang={translation === "urdu" ? "ur" : undefined} dir={translation === "urdu" ? "rtl" : undefined}>{verse.translations[translation] || "This translation is unavailable for this ayah."}</p>}
            <div className="ayah-footer"><button className="text-button" disabled={!ready} onClick={() => setNote(verse.verse_key)}><FilePenLine size={15} />{library.notes[verse.verse_key] ? "Edit note" : "Write note"}</button><button className="text-button muted" disabled={!!tafsirLoading} onClick={() => void openTafsir(verse.verse_key)}>{tafsirLoading === verse.verse_key ? "Loading…" : "Read tafsir"} <ChevronRight size={14} /></button></div>
            {tafsir?.key === verse.verse_key && <div className="tafsir"><div className="between"><strong>{tafsir.name}</strong><button className="icon-button" aria-label="Close tafsir" onClick={() => setTafsir(undefined)}><X size={16} /></button></div><p>{tafsir.text}</p></div>}
          </article>)}
          {!loading && !error && !verses.length && <div className="empty panel">No ayats returned. <button onClick={() => setRetry(retry + 1)}>Try again</button></div>}
          <div className="reading-pagination"><button className="button secondary" disabled={number <= 1} onClick={() => setNumber(number - 1)}><ChevronLeft size={16} /> Previous {kind}</button><button className="button secondary" disabled={number >= (kind === "surah" ? 114 : 30)} onClick={() => setNumber(number + 1)}>Next {kind} <ChevronRight size={16} /></button></div>
        </div>
      </section>
    </div>

    {/* Fixed Audio Player at Bottom */}
    <div className="audio-player">
      <span className="audio-icon"><Headphones size={21} /></span>
      <div>
        <strong>{audioLoading ? "Loading recitation…" : active === null ? "Listen & reflect" : `Ayah ${verses[active]?.verse_key}`}</strong>
        <small>Mishary Rashid Alafasy</small>
      </div>
      <button className="play-button" aria-label={playing ? "Pause recitation" : "Play recitation"} disabled={!verses.length || audioLoading} onClick={() => void togglePlayback()}>
        {playing ? <Pause size={20} /> : <Play size={20} />}
      </button>
      <button className="icon-button" aria-label="Next ayah" disabled={audioLoading || active !== null && active >= verses.length - 1 || !verses.length} onClick={() => void play(active === null ? 0 : active + 1)}>
        <SkipForward size={20} />
      </button>
      <button className={`icon-button ${repeat ? "is-saved" : ""}`} aria-label="Repeat current ayah" aria-pressed={repeat} onClick={() => setRepeat(!repeat)}>
        <Repeat size={19} />
      </button>
      <select className="audio-speed" aria-label="Playback speed" value={audioSpeed} onChange={(e) => {
        setAudioSpeed(Number(e.target.value));
        if (audio.current) audio.current.playbackRate = Number(e.target.value);
      }}>
        <option value={0.75}>0.75x</option>
        <option value={1}>1x</option>
        <option value={1.25}>1.25x</option>
        <option value={1.5}>1.5x</option>
      </select>
      <audio ref={audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => { setPlaying(false); setError("The recitation could not be loaded. Check your connection and try again."); }} onEnded={() => { if (repeat && active !== null) void play(active); else if (active !== null && active < verses.length - 1) void play(active + 1); else setPlaying(false); }} />
    </div>

    {note && <NoteEditor key={note} verseKey={note} onClose={() => setNote(undefined)} />}

  </>;
}
