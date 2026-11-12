"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Bookmark, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, FilePenLine, Headphones, Pause, Play, Repeat, Search, SkipForward, X } from "lucide-react";
import { getAyahAudio, getReading, getSurahs, getTafsir } from "@/lib/api";
import type { Surah, Verse } from "@/lib/models";
import { useLibrary } from "./library-provider";
import NoteEditor from "./notes";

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
  const [collapsedIndex, setCollapsedIndex] = useState<Set<number>>(new Set());
  const [goToVerseInput, setGoToVerseInput] = useState("");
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
      if (initialAyah) setTimeout(() => document.getElementById(`ayah-${initialAyah}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 100);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load this reading.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); playbackRequest.current++; audio.current?.pause(); };
  }, [kind, number, retry, initialAyah]);
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setGoToVerseInput("");
        document.getElementById("go-to-verse-input")?.focus();
      } else if (e.key === "ArrowRight" && !goToVerseInput) {
        e.preventDefault();
        if (kind === "surah" && number < 114) setNumber(number + 1);
        else if (kind === "juz" && number < 30) setNumber(number + 1);
      } else if (e.key === "ArrowLeft" && !goToVerseInput) {
        e.preventDefault();
        if (number > 1) setNumber(number - 1);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "b" && document.activeElement?.id.includes("ayah")) {
        e.preventDefault();
        const verseKey = document.activeElement?.id.replace("ayah-", "");
        if (verseKey) toggleAyat(verseKey);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [number, kind, goToVerseInput, toggleAyat]);
  function handleGoToVerse(input: string) {
    const trimmed = input.trim();
    if (!trimmed) return;
    const parts = trimmed.split(":").map(p => p.trim());
    if (parts.length === 2) {
      const surahNum = parseInt(parts[0], 10);
      if (surahNum >= 1 && surahNum <= 114) {
        setKind("surah");
        setNumber(surahNum);
        setGoToVerseInput("");
        setTimeout(() => {
          const ayahNum = parseInt(parts[1], 10);
          document.getElementById(`ayah-${surahNum}:${ayahNum}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        }, 100);
      }
    }
  }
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
  const currentSurah = surahs.find((surah) => surah.number === number);
  const options = kind === "surah" ? surahs.filter((surah) => `${surah.number} ${surah.name_english} ${surah.name_translation} ${surah.name_arabic}`.toLowerCase().includes(query.toLowerCase())) :
    Array.from({ length: 30 }, (_, index) => index + 1).filter((value) => `juz ${value}`.includes(query.toLowerCase()));
  return <>
    <div className="page-heading"><div><span className="eyebrow">READ · LISTEN · REFLECT</span><h1>The noble Quran<span className="brand-dot">.</span></h1><p className="muted">Timeless guidance. A personal journey, one ayah at a time.</p></div><span className="heading-icon"><BookOpen size={30} /></span></div>
    <div className="quran-layout"><aside className="quran-index panel">
      <div className="segmented"><button className={kind === "surah" ? "selected" : ""} onClick={() => { setKind("surah"); setNumber(1); setQuery(""); }}>Surah</button><button className={kind === "juz" ? "selected" : ""} onClick={() => { setKind("juz"); setNumber(1); setQuery(""); }}>Juz</button></div>
      <div className="search-field"><Search size={16} /><input placeholder={`Search ${kind}s…`} aria-label={`Search ${kind} index`} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <div className="index-list">
        {indexError && <p className="notice" role="alert">{indexError} <button onClick={() => setRetry(retry + 1)}>Retry</button></p>}
        {!indexError && kind === "surah" && !surahs.length && <p className="muted">Loading surah index…</p>}
        {options.map((option) => {
          const value = typeof option === "number" ? option : option.number;
          const isCollapsed = collapsedIndex.has(value);
          return <div key={value}>
            <button className={`index-row ${value === number ? "selected" : ""}`} onClick={() => setNumber(value)} aria-current={value === number ? "true" : undefined}>
              <span className="surah-number">{value}</span><span><strong>{typeof option === "number" ? `Juz ${value}` : option.name_english}</strong><small>{typeof option === "number" ? "Daily reading portion" : `${option.name_translation} · ${option.verses_count} ayats`}</small></span>
              {typeof option !== "number" && <span className="arabic" lang="ar">{option.name_arabic}</span>}
              {typeof option !== "number" && <button 
                className="icon-button collapse-toggle" 
                aria-label={isCollapsed ? "Expand" : "Collapse"}
                onClick={(e) => {
                  e.stopPropagation();
                  setCollapsedIndex(prev => {
                    const newSet = new Set(prev);
                    if (newSet.has(value)) newSet.delete(value);
                    else newSet.add(value);
                    return newSet;
                  });
                }}
              >{isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>}
            </button>
            {!isCollapsed && typeof option !== "number" && (
              <div className="surah-verses-preview">
                {verses.slice(0, 3).map((v, i) => (
                  <div key={i} className="preview-verse">{v.verse_key}</div>
                ))}
                {verses.length > 3 && <div className="preview-verse muted">+{verses.length - 3} more</div>}
              </div>
            )}
          </div>;
        })}
        {!options.length && (surahs.length > 0 || kind === "juz") && <p className="empty small">No matches found.</p>}
      </div>
    </aside>
    <section className="reader"><header className="reader-heading panel"><span className="eyebrow">{kind === "surah" ? `${currentSurah?.revelation_place || "QURAN"} · ${verses.length} AYATS` : "A DAILY PORTION"}</span>
      <div className="between"><h2>{kind === "juz" ? `Juz ${number}` : currentSurah?.name_english || `Surah ${number}`}</h2><span lang="ar" className="arabic reader-arabic">{kind === "surah" && currentSurah?.name_arabic}</span></div>
      <div className="reader-controls">
        <div className="go-to-verse">
          <input 
            id="go-to-verse-input"
            type="text" 
            placeholder="Go to verse (e.g., 2:286)" 
            value={goToVerseInput} 
            onChange={(e) => setGoToVerseInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleGoToVerse(goToVerseInput); }}
            title="Enter verse reference like 2:286 or press Ctrl+K"
            aria-label="Go to verse"
          />
        </div>
        <div className="reader-settings">
          <label><input type="checkbox" checked={showTranslation} onChange={(event) => setShowTranslation(event.target.checked)} /> Translation</label>
          <label><input type="checkbox" checked={showTransliteration} onChange={(event) => setShowTransliteration(event.target.checked)} /> Transliteration</label>
          <label><input type="checkbox" checked={urduScript} onChange={(event) => setUrduScript(event.target.checked)} /> Urdu Script</label>
          <select aria-label="Translation language" value={translation} onChange={(event) => setTranslation(event.target.value)}><option value="sahih_international">English · Sahih International</option><option value="pickthall">English · Pickthall</option><option value="yusuf_ali">English · Yusuf Ali</option><option value="urdu">Urdu</option><option value="french">French</option><option value="indonesian">Indonesian</option><option value="turkish">Turkish</option></select>
        </div>
      </div>
    </header>
    {error && <div className="notice" role="alert">{error} <button onClick={() => setRetry(retry + 1)}>Retry</button></div>}
    {loading && <div className="loading panel" role="status"><BookOpen size={28} /><p>Opening your reading…</p></div>}
    {verses.map((verse, index) => <article id={`ayah-${verse.verse_key}`} className={`ayah-card panel ${active === index ? "is-playing" : ""} ${urduScript ? "urdu-script" : ""}`} key={verse.verse_key}>
      <div className="between"><span className="ayah-reference">{verse.verse_key}</span><div className="ayah-actions">
        <button className="icon-button" aria-label={`Play ayah ${verse.verse_key}`} onClick={() => { if (active === index && playing) audio.current?.pause(); else void play(index); }}>{active === index && playing ? <Pause size={17} /> : <Play size={17} />}</button>
        <button className={`icon-button ${library.ayats.includes(verse.verse_key) ? "is-saved" : ""}`} disabled={!ready} aria-pressed={library.ayats.includes(verse.verse_key)} aria-label={`Bookmark ayah ${verse.verse_key}`} onClick={() => toggleAyat(verse.verse_key)}><Bookmark size={17} fill={library.ayats.includes(verse.verse_key) ? "currentColor" : "none"} /></button>
      </div></div>
      <p className="arabic ayah-text" dir="rtl" lang={urduScript ? "ur" : "ar"}>{verse.arabic}</p>
      {showTransliteration && <p className="transliteration">{verse.transliteration}</p>}
      {showTranslation && <p className="translation" lang={translation === "urdu" ? "ur" : undefined} dir={translation === "urdu" ? "rtl" : undefined}>{verse.translations[translation] || "This translation is unavailable for this ayah."}</p>}
      <div className="ayah-footer"><button className="text-button" disabled={!ready} onClick={() => setNote(verse.verse_key)}><FilePenLine size={15} />{library.notes[verse.verse_key] ? "Edit note" : "Write note"}</button><button className="text-button muted" disabled={!!tafsirLoading} onClick={() => void openTafsir(verse.verse_key)}>{tafsirLoading === verse.verse_key ? "Loading…" : "Read tafsir"} <ChevronRight size={14} /></button></div>
      {tafsir?.key === verse.verse_key && <div className="tafsir"><div className="between"><strong>{tafsir.name}</strong><button className="icon-button" aria-label="Close tafsir" onClick={() => setTafsir(undefined)}><X size={16} /></button></div><p>{tafsir.text}</p></div>}
    </article>)}
    {!loading && !error && !verses.length && <div className="empty panel">No ayats returned. <button onClick={() => setRetry(retry + 1)}>Try again</button></div>}
    <div className="reading-pagination"><button className="button secondary" disabled={number <= 1} onClick={() => setNumber(number - 1)}><ChevronLeft size={16} /> Previous {kind}</button><button className="button secondary" disabled={number >= (kind === "surah" ? 114 : 30)} onClick={() => setNumber(number + 1)}>Next {kind} <ChevronRight size={16} /></button></div>
    </section></div>
    <div className="audio-player"><span className="audio-icon"><Headphones size={21} /></span><div><strong>{audioLoading ? "Loading recitation…" : active === null ? "Listen & reflect" : `Ayah ${verses[active]?.verse_key}`}</strong><small>Mishary Rashid Alafasy</small></div>
      <button className="play-button" aria-label={playing ? "Pause recitation" : "Play recitation"} disabled={!verses.length || audioLoading} onClick={() => void togglePlayback()}>{playing ? <Pause size={20} /> : <Play size={20} />}</button>
      <button className="icon-button" aria-label="Next ayah" disabled={audioLoading || active !== null && active >= verses.length - 1 || !verses.length} onClick={() => void play(active === null ? 0 : active + 1)}><SkipForward size={20} /></button>
      <button className={`icon-button ${repeat ? "is-saved" : ""}`} aria-label="Repeat current ayah" aria-pressed={repeat} onClick={() => setRepeat(!repeat)}><Repeat size={19} /></button>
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
