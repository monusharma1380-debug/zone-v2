import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  ChevronDown,
  Disc3,
  Heart,
  Library,
  ListMusic,
  Menu,
  Music2,
  Pause,
  Play,
  Radio,
  Repeat2,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { rooms, tabLabels, tracks, type Room, type RoomId, type TabId, type Track } from "./data";

interface YTVideoData { video_id?: string; title?: string; author?: string }
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  nextVideo(): void;
  previousVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoData(): YTVideoData;
  loadPlaylist(playlist: string | { list: string; listType: string }): void;
  cuePlaylist(playlist: { list: string; listType: string; index?: number }): void;
  playVideoAt(index: number): void;
  setShuffle(shuffle: boolean): void;
  setLoop(loop: boolean): void;
}

interface YTNamespace {
  Player: new (id: string, options: {
    width: string;
    height: string;
    videoId?: string;
    playerVars: Record<string, number | string>;
    events: {
      onReady: (event: { target: YTPlayer }) => void;
      onStateChange: (event: { target: YTPlayer; data: number }) => void;
      onError: (event: { target: YTPlayer; data: number }) => void;
    };
  }) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const ytStates = { ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 };
const fallbackTrack: Track = {
  id: "",
  title: "Choose your first track",
  artist: "Your next favorite is waiting",
  year: null,
  room: "zone",
  moods: [],
  thumb: "",
};

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function App() {
  const [activeRoomId, setActiveRoomId] = useState<RoomId>(() => readStored("zone-room", "zone"));
  const [activeTab, setActiveTab] = useState<TabId>("deck");
  const [activeMood, setActiveMood] = useState("all");
  const [currentTrack, setCurrentTrack] = useState<Track>(fallbackTrack);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [volume, setVolume] = useState(72);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [query, setQuery] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readStored("zone-favorites", []));
  const [note, setNote] = useState(() => readStored<Record<string, string>>("zone-notes", {})["zone"] ?? "");
  const [notice, setNotice] = useState("");
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const playerRef = useRef<YTPlayer | null>(null);
  const activeRoomRef = useRef<RoomId>(activeRoomId);
  const repeatRef = useRef(repeat);
  const lastSkipAtRef = useRef(0);
  const room = rooms.find((item) => item.id === activeRoomId) ?? rooms[0];
  const activeMoodInfo = room.moods.find((mood) => mood.id === activeMood) ?? room.moods[0];
  const currentSource = currentTrack.id ? currentTrack : fallbackTrack;

  useEffect(() => {
    activeRoomRef.current = activeRoomId;
    localStorage.setItem("zone-room", activeRoomId);
    setActiveMood("all");
    const notes = readStored<Record<string, string>>("zone-notes", {});
    setNote(notes[activeRoomId] ?? "");
  }, [activeRoomId]);

  useEffect(() => {
    repeatRef.current = repeat;
    playerRef.current?.setLoop(repeat);
  }, [repeat]);

  useEffect(() => {
    localStorage.setItem("zone-favorites", JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    const notes = readStored<Record<string, string>>("zone-notes", {});
    notes[activeRoomId] = note;
    localStorage.setItem("zone-notes", JSON.stringify(notes));
  }, [activeRoomId, note]);

  const onPlayerState = useCallback((event: { target: YTPlayer; data: number }) => {
    const player = event.target;
    setPlaying(event.data === ytStates.playing || event.data === ytStates.buffering);
    if (event.data === ytStates.playing || event.data === ytStates.cued) {
      const data = player.getVideoData();
      const id = data.video_id ?? "";
      const found = tracks.find((track) => track.id === id);
      const nowPlaying: Track = found ?? {
        ...fallbackTrack,
        id,
        title: data.title || "Now playing from YouTube",
        artist: data.author || rooms.find((item) => item.id === activeRoomRef.current)?.name || "ZONE",
        room: activeRoomRef.current,
        thumb: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "",
      };
      setCurrentTrack(nowPlaying);
      localStorage.setItem("zone-last-played", JSON.stringify({ id: nowPlaying.id, room: activeRoomRef.current }));
    }
    if (event.data === ytStates.ended && repeatRef.current) {
      player.seekTo(0, true);
      player.playVideo();
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    const createPlayer = () => {
      if (disposed || !window.YT || playerRef.current) return;
      playerRef.current = new window.YT.Player("youtube-player", {
        width: "200",
        height: "200",
        playerVars: { autoplay: 0, controls: 0, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: ({ target }) => {
            if (disposed) return;
            setReady(true);
            target.setVolume(volume);
          },
          onStateChange: onPlayerState,
          onError: ({ target }) => {
            const now = Date.now();
            if (now - lastSkipAtRef.current < 350) return;
            lastSkipAtRef.current = now;
            setNotice("That video isn't available here. Skipping to the next track…");
            window.setTimeout(() => setNotice(""), 3800);
            target.nextVideo();
          },
        },
      });
    };

    if (window.YT) {
      createPlayer();
    } else {
      const existing = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
      if (!existing) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
      const previousCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previousCallback?.();
        createPlayer();
      };
    }
    return () => { disposed = true; };
  }, [onPlayerState, volume]);

  useEffect(() => {
    if (!ready || !playerRef.current) return;
    const updateTime = () => {
      const player = playerRef.current;
      if (!player) return;
      const length = player.getDuration();
      if (length > 0) {
        setDuration(length);
        setProgress(player.getCurrentTime());
      }
    };
    const timer = window.setInterval(updateTime, 700);
    return () => window.clearInterval(timer);
  }, [ready]);

  useEffect(() => {
    if (!ready || !playerRef.current) return;
    const saved = readStored<{ id: string; room: RoomId } | null>("zone-last-played", null);
    const track = saved ? tracks.find((item) => item.id === saved.id && item.room === saved.room) : undefined;
    const savedRoom = saved ? rooms.find((item) => item.id === saved.room) : undefined;
    if (!track || !savedRoom) return;
    playerRef.current.cuePlaylist({ list: savedRoom.playlistId, listType: "playlist", index: track.position });
    setCurrentTrack(track);
  }, [ready]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
      if (event.code === "Space") {
        event.preventDefault();
        togglePlayback();
      } else if (event.key === "ArrowRight") {
        playerRef.current?.nextVideo();
      } else if (event.key === "ArrowLeft") {
        playerRef.current?.previousVideo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const mediaSession = navigator.mediaSession;
    if ("MediaMetadata" in window) {
      mediaSession.metadata = new MediaMetadata({
        title: currentSource.title,
        artist: currentSource.artist,
        artwork: currentSource.thumb ? [{ src: currentSource.thumb, sizes: "480x360", type: "image/jpeg" }] : [],
      });
    }
    mediaSession.playbackState = playing ? "playing" : "paused";
    mediaSession.setActionHandler("play", () => playerRef.current?.playVideo());
    mediaSession.setActionHandler("pause", () => playerRef.current?.pauseVideo());
    mediaSession.setActionHandler("nexttrack", () => playerRef.current?.nextVideo());
    mediaSession.setActionHandler("previoustrack", () => playerRef.current?.previousVideo());
    return () => {
      mediaSession.setActionHandler("play", null);
      mediaSession.setActionHandler("pause", null);
      mediaSession.setActionHandler("nexttrack", null);
      mediaSession.setActionHandler("previoustrack", null);
    };
  }, [currentSource, playing]);

  const filteredTracks = useMemo(() => {
    return tracks.filter((track) => {
      if (track.room !== activeRoomId) return false;
      if (activeMood !== "all" && !track.moods.includes(activeMood)) return false;
      if (artistFilter !== "all" && track.artist !== artistFilter) return false;
      const searchable = `${track.title} ${track.artist} ${track.year ?? ""}`.toLowerCase();
      return searchable.includes(query.toLowerCase().trim());
    });
  }, [activeRoomId, activeMood, artistFilter, query]);
  const artists = [...new Set(tracks.filter((track) => track.room === activeRoomId).map((track) => track.artist))].sort();
  const isFavorite = Boolean(currentTrack.id && favoriteIds.includes(currentTrack.id));

  const togglePlayback = () => {
    if (!ready || !playerRef.current) {
      setNotice("Connecting to YouTube… try again in a moment.");
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    if (!currentTrack.id) {
      startRoom();
      return;
    }
    if (playing) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
  };

  const startRoom = (targetRoom: Room = room) => {
    if (!playerRef.current) {
      setNotice("Connecting to YouTube… try again in a moment.");
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    playerRef.current.loadPlaylist({ list: targetRoom.playlistId, listType: "playlist" });
    playerRef.current.playVideo();
    setCurrentTrack({ ...fallbackTrack, room: targetRoom.id, title: "Loading your room…" });
    setNotice("");
  };

  const changeRoom = (id: RoomId) => {
    setActiveRoomId(id);
    setRoomMenuOpen(false);
    setActiveTab("deck");
  };

  const toggleFavorite = () => {
    if (!currentTrack.id) return;
    setFavoriteIds((list) => list.includes(currentTrack.id)
      ? list.filter((id) => id !== currentTrack.id)
      : [...list, currentTrack.id]);
  };

  const toggleShuffle = () => {
    const next = !shuffle;
    setShuffle(next);
    playerRef.current?.setShuffle(next);
  };

  const changeVolume = (next: number) => {
    setVolume(next);
    playerRef.current?.setVolume(next);
  };

  const seek = (value: number) => {
    setProgress(value);
    playerRef.current?.seekTo(value, true);
  };

  const openYouTube = () => {
    const url = currentTrack.id
      ? `https://www.youtube.com/watch?v=${currentTrack.id}`
      : `https://www.youtube.com/playlist?list=${room.playlistId}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return "0:00";
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  };

  const selectTrack = (track: Track) => {
    playerRef.current?.loadPlaylist({ list: room.playlistId, listType: "playlist" });
    const index = track.position ?? tracks.filter((item) => item.room === activeRoomId).findIndex((item) => item.id === track.id);
    if (index >= 0) window.setTimeout(() => playerRef.current?.playVideoAt(index), 500);
    setActiveTab("deck");
  };

  const renderTrackList = (items: Track[]) => (
    <div className="track-list">
      {items.map((track, index) => (
        <button className={`track-row ${track.id === currentTrack.id ? "is-current" : ""}`} key={track.id} onClick={() => selectTrack(track)}>
          <span className="track-rank">{String(index + 1).padStart(2, "0")}</span>
          <span className="track-thumb">{track.thumb ? <img src={track.thumb} alt="" loading="lazy" /> : <Music2 size={17} />}</span>
          <span className="track-copy"><strong>{track.title}</strong><small>{track.artist}{track.year ? ` · ${track.year}` : ""}</small></span>
          <span className="track-mood">{track.moods[0]?.replaceAll("-", " ") ?? "untagged"}</span>
          <Play className="track-play" size={16} fill="currentColor" />
        </button>
      ))}
    </div>
  );

  const renderTab = () => {
    if (activeTab === "deck") {
      return (
        <section className="deck-layout">
          <div className="deck-copy">
            <div className="section-kicker"><span className="live-dot" /> NOW TUNED TO {room.name}</div>
            <h1 className="track-title">{currentSource.title}</h1>
            <p className="track-artist">{currentSource.artist}{currentSource.year ? ` · ${currentSource.year}` : ""}</p>
            <div className="now-playing-state"><span className={playing ? "equalizer is-playing" : "equalizer"}><i /><i /><i /><i /></span>{playing ? "NOW PLAYING" : ready ? "READY WHEN YOU ARE" : "CONNECTING TO THE FREQUENCY"}</div>
            <div className="deck-progress">
              <input aria-label="Seek through track" type="range" min="0" max={Math.max(duration, 1)} value={Math.min(progress, duration || 0)} onChange={(event) => seek(Number(event.target.value))} style={{ "--range-progress": `${duration ? progress / duration * 100 : 0}%` } as React.CSSProperties} />
              <div><span>{formatTime(progress)}</span><span>{formatTime(duration)}</span></div>
            </div>
            <div className="deck-controls">
              <button className={`icon-button ${shuffle ? "is-active" : ""}`} aria-label="Toggle shuffle" onClick={toggleShuffle}><SlidersHorizontal size={19} /></button>
              <button className="icon-button" aria-label="Previous track" onClick={() => playerRef.current?.previousVideo()}><SkipBack size={20} fill="currentColor" /></button>
              <button className="play-button large-play" aria-label={playing ? "Pause" : "Play"} onClick={togglePlayback}>{playing ? <Pause size={23} fill="currentColor" /> : <Play size={23} fill="currentColor" />}</button>
              <button className="icon-button" aria-label="Next track" onClick={() => playerRef.current?.nextVideo()}><SkipForward size={20} fill="currentColor" /></button>
              <button className={`icon-button ${repeat ? "is-active" : ""}`} aria-label="Toggle repeat" onClick={() => setRepeat((value) => !value)}><Repeat2 size={19} /></button>
            </div>
            <div className="deck-extras">
              <button className={`text-action ${isFavorite ? "is-favorite" : ""}`} onClick={toggleFavorite}><Heart size={16} fill={isFavorite ? "currentColor" : "none"} /> {isFavorite ? "Saved to favorites" : "Add to favorites"}</button>
              <label className="volume-control"><VolumeX size={15} /><input aria-label="Volume" type="range" min="0" max="100" value={volume} onChange={(event) => changeVolume(Number(event.target.value))} /><Volume2 size={16} /></label>
            </div>
            <button className="open-youtube" onClick={openYouTube}><ArrowDownRight size={15} /> OPEN ON YOUTUBE</button>
            <button className="room-play" onClick={() => startRoom()}><Play size={13} fill="currentColor" /> LISTEN TO THE {room.name} PLAYLIST</button>
          </div>
          <div className="turntable-wrap" aria-label="Animated turntable">
            <div className="turntable-label"><span>ZONE FM</span><span>33⅓ RPM</span></div>
            <div className={`vinyl ${playing ? "spinning" : ""}`}><div className="vinyl-grooves"><div className="vinyl-center"><span className="vinyl-wordmark">Z</span><small>{room.name}</small></div></div></div>
            <div className={`tonearm ${playing ? "tonearm-down" : ""}`}><span className="tonearm-head" /></div>
            <div className="turntable-footer"><span>EST. AFTER HOURS</span><span>{currentTrack.year ?? "∞"}</span></div>
          </div>
        </section>
      );
    }

    if (activeTab === "tuner") {
      return (
        <section className="content-panel">
          <div className="panel-heading"><div><div className="section-kicker">FIND YOUR FREQUENCY</div><h2>What kind of night is it?</h2></div><Radio size={25} /></div>
          <p className="panel-intro">Choose a feeling. We'll find you a place to land.</p>
          <div className="mood-grid">{room.moods.map((mood, index) => (
            <button className={`mood-card mood-card-${index + 1} ${activeMood === mood.id ? "selected" : ""}`} key={mood.id} onClick={() => { setActiveMood(mood.id); setActiveTab("tuner"); }}>
              <span className="mood-number">0{index + 1}</span><strong>{mood.name}</strong><span>{mood.line}</span>{activeMood === mood.id && <Check size={17} className="mood-check" />}
            </button>
          ))}</div>
          <div className="results-heading"><div><span className="section-kicker">A LITTLE SOMETHING FOR</span><h3>{activeMoodInfo.name}</h3></div><span className="result-count">{filteredTracks.length} TRACKS</span></div>
          {filteredTracks.length ? renderTrackList(filteredTracks) : <EmptyState />}
          {notice && <p className="inline-notice">{notice}</p>}
        </section>
      );
    }

    if (activeTab === "library") {
      return (
        <section className="content-panel">
          <div className="panel-heading"><div><div className="section-kicker">YOUR ROOMS, YOUR RECORDS</div><h2>The library</h2></div><Library size={25} /></div>
          <div className="library-filters">
            <label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search songs or artists…" /></label>
            <label className="select-field"><span>ARTIST</span><select value={artistFilter} onChange={(event) => setArtistFilter(event.target.value)}><option value="all">All artists</option>{artists.map((artist) => <option key={artist}>{artist}</option>)}</select><ChevronDown size={15} /></label>
            <label className="select-field"><span>MOOD</span><select value={activeMood} onChange={(event) => setActiveMood(event.target.value)}>{room.moods.map((mood) => <option value={mood.id} key={mood.id}>{mood.name}</option>)}</select><ChevronDown size={15} /></label>
          </div>
          {filteredTracks.length ? renderTrackList(filteredTracks) : <EmptyState />}
          <p className="library-footnote">FILTERING {room.name} · TRACKS ARE INDEXED LOCALLY, PLAYED ON YOUTUBE</p>
        </section>
      );
    }

    if (activeTab === "verse") {
      return (
        <section className="verse-stage">
          <div className="section-kicker">A MOMENT, NOT A LYRIC SHEET</div>
          <div className="verse-card">
            <span className="quote-mark">“</span>
            <p>{activeMoodInfo?.line ?? "Some songs say what you can't."}</p>
            <div className="verse-divider" />
            <div className="verse-track"><Disc3 size={19} /><span><strong>{currentSource.title}</strong><small>{currentSource.artist}</small></span></div>
            <div className="verse-brand"><span>ZONE</span><span>YOUR WORDS. YOUR MOMENT.</span></div>
          </div>
          <p className="verse-caption">A feeling of your own, paired with the song that found you.</p>
        </section>
      );
    }

    return (
      <section className="content-panel notes-panel">
        <div className="panel-heading"><div><div className="section-kicker">JUST FOR YOU</div><h2>Leave a little note.</h2></div><Music2 size={25} /></div>
        <p className="panel-intro">A line to remember this moment by. It stays on this device.</p>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={240} placeholder="Somewhere between the last song and the next…" />
        <div className="note-footer"><span>{note.length}/240</span><span><Check size={14} /> SAVED ON THIS DEVICE</span></div>
        <div className="note-track"><Disc3 size={17} /><span>LISTENING TO <strong>{currentSource.title}</strong></span></div>
      </section>
    );
  };

  return (
    <main className="app-shell" data-room={activeRoomId}>
      <header className="topbar">
        <button className="brand-mark" onClick={() => { setActiveRoomId("zone"); setActiveTab("deck"); }} aria-label="ZONE home"><span className="brand-symbol">Z</span><span>ZONE<span className="brand-period">.</span></span></button>
        <nav className="room-nav" aria-label="Choose a room">{rooms.map((item) => (
          <button key={item.id} className={item.id === activeRoomId ? "active" : ""} onClick={() => changeRoom(item.id)}>{item.name}</button>
        ))}</nav>
        <div className="topbar-right"><span className="topbar-status"><i /> {playing ? "ON AIR" : "AFTER HOURS"}</span>
          <button className="mobile-room-trigger" onClick={() => setRoomMenuOpen((value) => !value)} aria-label="Choose room"><Menu size={19} /><span>{room.name}</span><ChevronDown size={14} /></button>
        </div>
      </header>

      {roomMenuOpen && <div className="mobile-room-menu">{rooms.map((item) => <button key={item.id} onClick={() => changeRoom(item.id)} className={item.id === activeRoomId ? "active" : ""}>{item.name}</button>)}</div>}

      <section className="room-heading">
        <div className="room-heading-copy"><span className="section-kicker">{room.eyebrow}</span><h1>{room.name}</h1><p>{room.tagline}</p></div>
        <div className="room-heading-aside"><span className="room-stamp">VOL. 0{rooms.findIndex((item) => item.id === room.id) + 1}<br /><small>ROOM SELECTED</small></span><p>{room.description}</p></div>
      </section>

      <nav className="subnav" aria-label={`${room.name} sections`}>
        {(["deck", "tuner", "verse", "library", "notes"] as TabId[]).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={activeTab === tab ? "active" : ""}>
            {tab === "deck" ? <Disc3 size={15} /> : tab === "tuner" ? <Radio size={15} /> : tab === "verse" ? <Music2 size={15} /> : tab === "library" ? <ListMusic size={15} /> : <span className="note-icon">✳</span>}
            {tabLabels[tab]}
          </button>
        ))}
        <span className="subnav-line" />
      </nav>

      <div className="tab-content" key={`${activeRoomId}-${activeTab}`}>{renderTab()}</div>

      <footer className="ambient-footer"><span>STAY A LITTLE LONGER</span><span>MADE FOR THE HOURS BETWEEN</span><span>ZONE FM <i>✳</i></span></footer>

      <aside className="mini-player" aria-label="Mini player">
        <div className="mini-track-art"><Disc3 size={22} className={playing ? "mini-spinning" : ""} /></div>
        <div className="mini-track-info"><strong>{currentSource.title}</strong><span>{currentSource.artist}</span></div>
        <div className="mini-controls"><button aria-label="Previous track" onClick={() => playerRef.current?.previousVideo()}><SkipBack size={16} fill="currentColor" /></button><button className="mini-play" aria-label={playing ? "Pause" : "Play"} onClick={togglePlayback}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</button><button aria-label="Next track" onClick={() => playerRef.current?.nextVideo()}><SkipForward size={16} fill="currentColor" /></button></div>
        <div className="mini-progress"><span style={{ width: `${duration ? Math.min(progress / duration * 100, 100) : 0}%` }} /></div>
        <div className="mini-time">{formatTime(progress)} <span>/</span> {formatTime(duration)}</div>
        <button className={`mini-heart ${isFavorite ? "is-favorite" : ""}`} aria-label="Favorite track" onClick={toggleFavorite}><Heart size={17} fill={isFavorite ? "currentColor" : "none"} /></button>
        <button className="mini-open" onClick={openYouTube} aria-label="Open on YouTube"><ArrowRight size={17} /></button>
      </aside>

      <div id="youtube-player" className="youtube-player" aria-label="YouTube music player" />
      {notice && <div className="toast"><span className="live-dot" />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
    </main>
  );
}

function EmptyState() {
  const [showInstructions, setShowInstructions] = useState(false);
  return (
    <div className="empty-state">
      <span className="empty-icon"><Disc3 size={25} /></span>
      <h3>The shelves are waiting.</h3>
      <p>Sync your playlist index to search songs, filter moods, and find your next track.</p>
      <button onClick={() => setShowInstructions((visible) => !visible)}>HOW TO FILL THE LIBRARY <ArrowRight size={14} /></button>
      {showInstructions && <p className="sync-instructions">Set <code>YOUTUBE_API_KEY</code>, run <code>npm.cmd run sync:tracks</code>, then add mood tags to tracks.json.</p>}
    </div>
  );
}

export default App;
