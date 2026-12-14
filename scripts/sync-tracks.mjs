import { writeFile } from "node:fs/promises";

const apiKey = process.env.YOUTUBE_API_KEY;
if (!apiKey) {
  throw new Error("Set YOUTUBE_API_KEY before running npm run sync:tracks.");
}

const playlists = [
  { room: "moshpit", playlistId: "PLGZEfLX86na4" },
  { room: "zone", playlistId: "PLn1GZB-u7fvyTHx68mbO9YiVBiHtzMJWE" },
  { room: "chill", playlistId: "PLXjh3hjQ-MOs" },
  { room: "era", playlistId: "PLJzqyUzNNaEA" },
  { room: "vault", playlistId: "PLEE98ZSbw5DM" },
];

async function fetchPlaylist({ room, playlistId }) {
  const items = [];
  let pageToken;

  do {
    const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
    url.search = new URLSearchParams({
      part: "snippet,contentDetails",
      maxResults: "50",
      playlistId,
      key: apiKey,
      ...(pageToken ? { pageToken } : {}),
    }).toString();

    const response = await fetch(url);
    if (!response.ok) {
      const details = await response.text();
      throw new Error(`YouTube API request failed (${response.status}): ${details}`);
    }

    const data = await response.json();
    for (const item of data.items ?? []) {
      const videoId = item.contentDetails?.videoId;
      const snippet = item.snippet;
      if (!videoId || !snippet?.title || snippet.title === "Private video" || snippet.title === "Deleted video") continue;
      items.push({
        id: videoId,
        snippet,
        position: snippet.position,
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  const videoDetails = new Map();
  for (let offset = 0; offset < items.length; offset += 50) {
    const ids = items.slice(offset, offset + 50).map((item) => item.id);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.search = new URLSearchParams({ part: "snippet", id: ids.join(","), key: apiKey }).toString();
    const response = await fetch(url);
    if (!response.ok) {
      const details = await response.text();
      throw new Error(`YouTube video lookup failed (${response.status}): ${details}`);
    }
    const data = await response.json();
    for (const video of data.items ?? []) videoDetails.set(video.id, video.snippet);
  }

  return items.flatMap(({ id, snippet, position }) => {
    const details = videoDetails.get(id);
    if (!details) return [];
    const thumbnail = details.thumbnails?.maxres ?? details.thumbnails?.standard ?? details.thumbnails?.high ?? details.thumbnails?.default;
    return [{
      id,
      title: details.title || snippet.title,
      artist: details.channelTitle || snippet.videoOwnerChannelTitle || "Unknown artist",
      year: details.publishedAt ? new Date(details.publishedAt).getFullYear() : null,
      room,
      moods: [],
      thumb: thumbnail?.url ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      position,
    }];
  });
}

const tracks = [];
for (const playlist of playlists) {
  tracks.push(...await fetchPlaylist(playlist));
}

await writeFile(new URL("../tracks.json", import.meta.url), `${JSON.stringify(tracks, null, 2)}\n`);
console.log(`Saved ${tracks.length} available tracks to tracks.json`);
