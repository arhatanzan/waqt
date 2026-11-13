"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Bookmark, ChevronLeft, ChevronRight, FilePenLine, Headphones, Pause, Play, Repeat, Search, SkipForward, X, ChevronDown, Settings } from "lucide-react";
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pane2Collapsed, setPane2Collapsed] = useState(false);
  const [pane3Collapsed, setPane3Collapsed] = useState(false);
  const [headerMainNavCollapsed, setHeaderMainNavCollapsed] = useState(false);
  const [headerQuranNavCollapsed, setHeaderQuranNavCollapsed] = useState(false);
  const [headerSettingsCollapsed, setHeaderSettingsCollapsed] = useState(false);
  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [navigationTab, setNavigationTab] = useState<"surah" | "verse" | "juz" | "page" | "listen" | "reflect" | "study" | "bookmark">("surah");
  const [verseInput, setVerseInput] = useState("");
  const [scriptSelection, setScriptSelection] = useState<"english" | "urdu" | "arabic">("english");
  const [fontSize, setFontSize] = useState(16);
  const [layoutMode, setLayoutMode] = useState<"arabic-only" | "with-translation">("with-translation");
  const [selectedReciter, setSelectedReciter] = useState("https://cdn.alquran.cloud/media/audio/mishari-alafasy/");
  const [showSettings, setShowSettings] = useState(false);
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
        setShowNavigationModal(!showNavigationModal);
        setVerseInput("");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showNavigationModal]);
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
    {/* Compact Header with Breadcrumbs */}
    <div className="page-heading">
      <div>
        <span className="eyebrow">{kind === "surah" ? `${currentSurah?.revelation_place || "QURAN"}` : "A DAILY PORTION"}</span>
        <h1>{kind === "juz" ? `Juz ${number}` : currentSurah?.name_english || `Surah ${number}`}</h1>
      </div>
      <button className="nav-modal-trigger" onClick={() => setShowNavigationModal(true)} title="Open navigation (Ctrl+K)">
        <kbd>⌘K</kbd>
      </button>
    </div>

    {/* Three-Pane Vertical Navigation Layout */}
    <div className="quran-layout">
      {/* Pane 1: Primary App Navigation (slim vertical bar) */}
      <nav className="quran-pane-primary">
        <div className="quran-pane-primary-toggle">
          <button
            className={kind === "surah" ? "active" : ""}
            onClick={() => { setKind("surah"); setNumber(1); setQuery(""); }}
            title="Read by Surah"
            aria-label="Read by Surah"
          >
            <BookOpen size={20} />
          </button>
          <button
            className={kind === "juz" ? "active" : ""}
            onClick={() => { setKind("juz"); setNumber(1); setQuery(""); }}
            title="Read by Juz"
            aria-label="Read by Juz"
          >
            <Bookmark size={20} />
          </button>
          <button
            className={pane2Collapsed ? "" : "active"}
            onClick={() => setPane2Collapsed(!pane2Collapsed)}
            title={pane2Collapsed ? "Expand navigation" : "Collapse navigation"}
            aria-label={pane2Collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            <ChevronLeft size={20} />
          </button>
        </div>
      </nav>

      {/* Pane 2: Content Index (collapsible) */}
      <aside className={`quran-index panel ${pane2Collapsed ? "collapsed" : ""}`}>
        <div className="segmented">
          <button className={kind === "surah" ? "selected" : ""} onClick={() => { setKind("surah"); setNumber(1); setQuery(""); }}>Surah</button>
          <button className={kind === "juz" ? "selected" : ""} onClick={() => { setKind("juz"); setNumber(1); setQuery(""); }}>Juz</button>
        </div>
        <div className="search-field">
          <Search size={16} />
          <input placeholder={`Search ${kind}s…`} aria-label={`Search ${kind} index`} value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="index-list">
          {indexError && <p className="notice" role="alert">{indexError} <button onClick={() => setRetry(retry + 1)}>Retry</button></p>}
          {!indexError && kind === "surah" && !surahs.length && <p className="muted">Loading surah index…</p>}
          {options.map((option) => {
            const value = typeof option === "number" ? option : option.number;
            return <div key={value}>
              <div className={`index-row ${value === number ? "selected" : ""}`} onClick={() => setNumber(value)} role="button" tabIndex={0} aria-current={value === number ? "true" : undefined}>
                <span className="surah-number">{value}</span><span><strong>{typeof option === "number" ? `Juz ${value}` : option.name_english}</strong><small>{typeof option === "number" ? "Daily reading" : `${option.name_translation} · ${option.verses_count} ayats`}</small></span>
                {typeof option !== "number" && <span className="arabic" lang="ar">{option.name_arabic}</span>}
              </div>
            </div>;
          })}
          {!options.length && (surahs.length > 0 || kind === "juz") && <p className="empty small">No matches found.</p>}
        </div>
      </aside>

      {/* Pane 3: Contextual Tools & Settings (collapsible) */}
      <aside className={`quran-settings-pane ${pane3Collapsed ? "collapsed" : ""}`}>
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

        <button
          className="quran-settings-toggle"
          onClick={() => setPane3Collapsed(!pane3Collapsed)}
          title={pane3Collapsed ? "Expand settings" : "Collapse settings"}
          aria-label={pane3Collapsed ? "Expand settings" : "Collapse settings"}
        >
          <ChevronLeft size={18} />
        </button>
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
            <p className="arabic ayah-text" dir="rtl" lang={urduScript ? "ur" : "ar"}>{verse.arabic}</p>
            {showTransliteration && <p className="transliteration">{verse.transliteration}</p>}
            {showTranslation && <p className="translation" lang={translation === "urdu" ? "ur" : undefined} dir={translation === "urdu" ? "rtl" : undefined}>{verse.translations[translation] || "This translation is unavailable for this ayah."}</p>}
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

    {showNavigationModal && (
      <div className="nav-modal-overlay" onClick={() => setShowNavigationModal(false)}>
        <div className="nav-modal" onClick={(e) => e.stopPropagation()}>
          <div className="nav-modal-header">
            <div className="nav-tabs-container">
              <div className="nav-tabs">
                <button className={`nav-tab ${navigationTab === "surah" ? "active" : ""}`} onClick={() => { setNavigationTab("surah"); setVerseInput(""); }}>Surah</button>
                <button className={`nav-tab ${navigationTab === "verse" ? "active" : ""}`} onClick={() => { setNavigationTab("verse"); setVerseInput(""); }}>Verse</button>
                <button className={`nav-tab ${navigationTab === "juz" ? "active" : ""}`} onClick={() => { setNavigationTab("juz"); setVerseInput(""); }}>Juz</button>
                <button className={`nav-tab ${navigationTab === "listen" ? "active" : ""}`} onClick={() => { setNavigationTab("listen"); setVerseInput(""); }}>Listen</button>
                <button className={`nav-tab ${navigationTab === "reflect" ? "active" : ""}`} onClick={() => { setNavigationTab("reflect"); setVerseInput(""); }}>Reflect</button>
                <button className={`nav-tab ${navigationTab === "study" ? "active" : ""}`} onClick={() => { setNavigationTab("study"); setVerseInput(""); }}>Study</button>
                <button className={`nav-tab ${navigationTab === "bookmark" ? "active" : ""}`} onClick={() => { setNavigationTab("bookmark"); setVerseInput(""); }}>Saved</button>
              </div>
            </div>
            <div className="nav-header-controls">
              <button className="nav-settings-btn" onClick={() => setShowSettings(!showSettings)} title="Settings">⚙</button>
              <button className="nav-close" onClick={() => setShowNavigationModal(false)}><X size={20} /></button>
            </div>
          </div>

          {showSettings && (
            <div className="nav-settings-panel">
              <div className="settings-group">
                <label>Script</label>
                <div className="script-buttons">
                  <button className={`script-btn ${scriptSelection === "english" ? "active" : ""}`} onClick={() => setScriptSelection("english")}>English</button>
                  <button className={`script-btn ${scriptSelection === "urdu" ? "active" : ""}`} onClick={() => setScriptSelection("urdu")}>Urdu</button>
                  <button className={`script-btn ${scriptSelection === "arabic" ? "active" : ""}`} onClick={() => setScriptSelection("arabic")}>Arabic</button>
                </div>
              </div>
              
              <div className="settings-group">
                <label>Font Size: {fontSize}px</label>
                <input type="range" min="12" max="28" value={fontSize} onChange={(e) => setFontSize(parseInt(e.target.value))} className="slider" />
              </div>

              <div className="settings-group">
                <label>Layout</label>
                <div className="layout-buttons">
                  <button className={`layout-btn ${layoutMode === "arabic-only" ? "active" : ""}`} onClick={() => setLayoutMode("arabic-only")}>Arabic Only</button>
                  <button className={`layout-btn ${layoutMode === "with-translation" ? "active" : ""}`} onClick={() => setLayoutMode("with-translation")}>With Translation</button>
                </div>
              </div>

              <div className="settings-group">
                <label>Playback Speed: {audioSpeed}x</label>
                <div className="speed-buttons">
                  {[0.75, 1, 1.25, 1.5].map(speed => (
                    <button key={speed} className={`speed-btn ${audioSpeed === speed ? "active" : ""}`} onClick={() => { if (audio.current) audio.current.playbackRate = speed; setAudioSpeed(speed); }}>
                      {speed}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-group">
                <label>Reciter</label>
                <select value={selectedReciter} onChange={(e) => setSelectedReciter(e.target.value)} className="reciter-select">
                  <option value="https://cdn.alquran.cloud/media/audio/mishari-alafasy/">Mishari Alafasy</option>
                  <option value="https://cdn.alquran.cloud/media/audio/abdul_basit_mujawwad/">Abdul Basit (Mujawwad)</option>
                  <option value="https://cdn.alquran.cloud/media/audio/abdul_basit_murattal/">Abdul Basit (Murattal)</option>
                  <option value="https://cdn.alquran.cloud/media/audio/ahmed_al_ajmi/">Ahmed Al-Ajmi</option>
                  <option value="https://cdn.alquran.cloud/media/audio/fares_abbad/">Fares Abbad</option>
                </select>
              </div>
            </div>
          )}

          <div className="nav-tip">Tip: try navigating with <kbd>ctrl</kbd> <kbd>K</kbd></div>
          
          <div className="nav-search">
            <Search size={16} />
            <input 
              type="text" 
              placeholder={
                navigationTab === "verse" ? "Surah:Verse (e.g., 2:286)" :
                navigationTab === "surah" ? "Search Surah" :
                navigationTab === "juz" ? "Search Juz" :
                navigationTab === "listen" ? "Select reciter and navigate" :
                navigationTab === "reflect" ? "Search tafsir/commentary" :
                navigationTab === "study" ? "Search topics" :
                navigationTab === "bookmark" ? "Search bookmarks" :
                "Search..."
              }
              value={verseInput}
              onChange={(e) => setVerseInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && navigationTab === "verse") {
                  const parts = verseInput.split(":").map(p => p.trim());
                  if (parts.length === 2) {
                    const surahNum = parseInt(parts[0], 10);
                    if (surahNum >= 1 && surahNum <= 114) {
                      setKind("surah");
                      setNumber(surahNum);
                      setShowNavigationModal(false);
                      setTimeout(() => {
                        const ayahNum = parseInt(parts[1], 10);
                        document.getElementById(`ayah-${surahNum}:${ayahNum}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
                      }, 50);
                    }
                  }
                }
              }}
              autoFocus
              aria-label={`Search ${navigationTab}`}
            />
          </div>

          <div className="nav-list">
            {navigationTab === "surah" && (
              <>
                {surahs.filter(s => s.name_english.toLowerCase().includes(verseInput.toLowerCase()) || s.name_arabic.includes(verseInput)).map(surah => (
                  <button key={surah.number} className={`nav-item ${surah.number === number && kind === "surah" ? "active" : ""}`} onClick={() => {
                    setKind("surah");
                    setNumber(surah.number);
                    setShowNavigationModal(false);
                  }}>
                    <span className="nav-number">{surah.number}</span>
                    <span className="nav-name">{surah.name_english}</span>
                    <span className="nav-translation">{surah.name_translation}</span>
                  </button>
                ))}
              </>
            )}
            
            {navigationTab === "verse" && (
              <div className="nav-verse-helper">
                <p>Enter verse reference</p>
                <p className="muted">Format: Surah:Verse (e.g., 2:286)</p>
              </div>
            )}
            
            {navigationTab === "juz" && (
              <>
                {Array.from({ length: 30 }, (_, i) => i + 1).map(juz => (
                  <button key={juz} className={`nav-item ${juz === number && kind === "juz" ? "active" : ""}`} onClick={() => {
                    setKind("juz");
                    setNumber(juz);
                    setShowNavigationModal(false);
                  }}>
                    <span className="nav-number">{juz}</span>
                    <span className="nav-name">Juz {juz}</span>
                    <span className="nav-translation">Daily portion</span>
                  </button>
                ))}
              </>
            )}
            
            {navigationTab === "listen" && (
              <div className="nav-section">
                <div className="nav-section-header">
                  <h3><Headphones size={16} /> Audio Navigation</h3>
                </div>
                <div className="listen-content">
                  <div className="reciter-info">
                    <p>Current Reciter: {selectedReciter.includes("mishari") ? "Mishari Alafasy" : "Selected Reciter"}</p>
                  </div>
                  <div className="audio-controls">
                    <button className="nav-item" onClick={() => { if (active !== null) void play(active); setShowNavigationModal(false); }}>
                      <Play size={16} /> Resume Playing
                    </button>
                    <button className="nav-item" onClick={() => { audio.current?.pause(); setShowNavigationModal(false); }}>
                      <Pause size={16} /> Pause
                    </button>
                    <button className="nav-item" onClick={() => { setRepeat(!repeat); }}>
                      <Repeat size={16} /> {repeat ? "Repeat: ON" : "Repeat: OFF"}
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {navigationTab === "reflect" && (
              <div className="nav-section">
                <div className="nav-section-header">
                  <h3>📖 Tafsir & Reflection</h3>
                </div>
                <div className="reflect-content">
                  <p className="info-text">View tafsir (scholarly interpretation) for any verse by clicking on it in the main reader.</p>
                  <p className="info-text">Reflection tools help you meditate on the meanings and apply them to your life.</p>
                </div>
              </div>
            )}
            
            {navigationTab === "study" && (
              <div className="nav-section">
                <div className="nav-section-header">
                  <h3>🎓 Study Tools</h3>
                </div>
                <div className="study-content">
                  <p className="info-text">Toggle transliteration to learn pronunciation</p>
                  <p className="info-text">Read word-by-word translations for deeper understanding</p>
                  <p className="info-text">Use different translation languages for comparison</p>
                </div>
              </div>
            )}
            
            {navigationTab === "bookmark" && (
              <div className="nav-section">
                <div className="nav-section-header">
                  <h3><Bookmark size={16} /> Saved Verses</h3>
                </div>
                <div className="bookmark-content">
                  {library.ayats.length > 0 ? (
                    <>
                      {library.ayats.filter(ayat => ayat.toLowerCase().includes(verseInput.toLowerCase())).map(ayat => (
                        <button key={ayat} className="nav-item" onClick={() => {
                          const [surah, verse] = ayat.split(":").map(n => parseInt(n, 10));
                          setKind("surah");
                          setNumber(surah);
                          setShowNavigationModal(false);
                          setTimeout(() => {
                            document.getElementById(`ayah-${ayat}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
                          }, 50);
                        }}>
                          <Bookmark size={14} fill="currentColor" /> {ayat}
                        </button>
                      ))}
                    </>
                  ) : (
                    <p className="info-text">No saved verses yet. Click the bookmark icon on any verse to save it.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )}
  </>;
}
