import { getUnifiedMusiclyPlaylists } from './publicPlaylistsDB';
import { getLocalUserPlaylists } from './userPlaylistsDB';

/**
 * Returns Musicly official + user playlists matching a search query,
 * with a resolved cover URL and first playable track for instant play.
 */
export function searchPlaylistsForQuery(tracks = [], publicPlaylists = [], user = null, query = '', limit = 5) {
  const q = String(query || '').trim().toLowerCase();
  const safeTracks = Array.isArray(tracks) ? tracks : [];
  const official = getUnifiedMusiclyPlaylists(safeTracks, publicPlaylists || []);
  const personal = user ? getLocalUserPlaylists(user) : [];
  const merged = [...(personal || []), ...(official || [])].filter(Boolean);

  const trackMap = new Map(safeTracks.map((t) => [t.id, t]));

  const matches = q
    ? merged.filter((pl) => {
        const name = String(pl.name || pl.title || '').toLowerCase();
        const desc = String(pl.desc || pl.description || '').toLowerCase();
        const lang = String(pl.language || '').toLowerCase();
        return name.includes(q) || desc.includes(q) || lang.includes(q);
      })
    : [];

  return matches.slice(0, limit).map((pl) => {
    const ids = Array.isArray(pl.trackIds) ? pl.trackIds : [];
    const firstTrack = ids.map((id) => trackMap.get(id)).find(Boolean) || null;
    return {
      id: pl.id,
      name: pl.name || pl.title || 'Playlist',
      count: ids.length,
      cover: pl.cover || pl.coverUrl || firstTrack?.cover || firstTrack?.coverUrl || '',
      firstTrack,
      isOfficial: Boolean(pl.isOfficial || pl.isBuiltIn),
      raw: pl,
    };
  });
}
