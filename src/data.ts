import indexedTracks from "../tracks.json";

export type RoomId = "zone" | "moshpit" | "chill" | "era" | "vault";
export type TabId = "deck" | "tuner" | "verse" | "library" | "notes";

export interface Track {
  id: string;
  title: string;
  artist: string;
  year: number | null;
  room: RoomId;
  moods: string[];
  thumb: string;
  position?: number;
}

export interface Mood {
  id: string;
  name: string;
  line: string;
}

export interface Room {
  id: RoomId;
  name: string;
  eyebrow: string;
  tagline: string;
  description: string;
  playlistId: string;
  moods: Mood[];
}

export const rooms: Room[] = [
  {
    id: "zone",
    name: "ZONE",
    eyebrow: "YOUR AFTER-HOURS FREQUENCY",
    tagline: "For the thoughts that only show up after dark.",
    description: "A little space between where you are and where you’re going.",
    playlistId: "PLn1GZB-u7fvyTHx68mbO9YiVBiHtzMJWE",
    moods: [
      { id: "all", name: "All moods", line: "Whatever you're feeling, let it find its sound." },
      { id: "3am", name: "3 AM", line: "For the thoughts that get louder after midnight." },
      { id: "rain", name: "Rain", line: "Let the whole world blur for a while." },
      { id: "long-drive", name: "Long drive", line: "No destination. Just one more song." },
      { id: "memories", name: "Memories", line: "Some songs know exactly where to take you." },
      { id: "mountains", name: "Mountains", line: "A little more sky, a little less noise." },
      { id: "missing-someone", name: "Missing someone", line: "For the name you still don't say out loud." },
    ],
  },
  {
    id: "moshpit",
    name: "MOSHPIT",
    eyebrow: "NO QUIET CORNERS",
    tagline: "Turn it up. Let the room shake.",
    description: "All that noise you’ve been holding in? Let it out.",
    playlistId: "PLGZEfLX86na4",
    moods: [
      { id: "all", name: "All energy", line: "No holding back tonight." },
      { id: "rage", name: "Rage", line: "Give the noise somewhere to go." },
      { id: "hype", name: "Hype", line: "One more track. One more round." },
      { id: "bars", name: "Bars", line: "Every line lands a little harder." },
    ],
  },
  {
    id: "chill",
    name: "CHILL KINDA GUY",
    eyebrow: "TAKE THE LONG WAY",
    tagline: "Windows down. Nothing to prove.",
    description: "Somewhere between the sunset and getting there.",
    playlistId: "PLXjh3hjQ-MOs",
    moods: [
      { id: "all", name: "Any kind of chill", line: "Take your time getting nowhere." },
      { id: "sunset", name: "Sunset", line: "The sky's doing that thing again." },
      { id: "slow-drive", name: "Slow drive", line: "No rush to get where you're going." },
      { id: "soft", name: "Soft hours", line: "Be gentle with yourself tonight." },
    ],
  },
  {
    id: "era",
    name: "ERA",
    eyebrow: "A LITTLE THROWBACK",
    tagline: "Back when every song felt like a memory.",
    description: "The hooks, the heartbreaks, the years that stayed with us.",
    playlistId: "PLJzqyUzNNaEA",
    moods: [
      { id: "all", name: "All eras", line: "Some years never really leave." },
      { id: "2000s", name: "2000s", line: "A ringtone, a bus ride, a whole other life." },
      { id: "2010s", name: "2010s", line: "Remember when this was the song?" },
      { id: "nostalgia", name: "Nostalgia", line: "Not everything was better. This still is." },
    ],
  },
  {
    id: "vault",
    name: "VAULT",
    eyebrow: "NOT FOR THE ALGORITHM",
    tagline: "The ones you had to find for yourself.",
    description: "Deep cuts, late discoveries, and songs worth keeping close.",
    playlistId: "PLEE98ZSbw5DM",
    moods: [
      { id: "all", name: "All finds", line: "There's always another layer." },
      { id: "deep-cuts", name: "Deep cuts", line: "The album track that deserved more." },
      { id: "underground", name: "Underground", line: "A small room for a sound of your own." },
      { id: "rare", name: "Rare finds", line: "You weren't supposed to find this one." },
    ],
  },
];

export const tracks = indexedTracks as Track[];

export const tabLabels: Record<TabId, string> = {
  deck: "Deck",
  tuner: "Tuner",
  verse: "Verse",
  library: "Library",
  notes: "Notes",
};
