// Display names + outbound links keyed by the artist slug from source folder
// titles ("daimon b - nogrip" → slug "daimon b"). Survives `npm run media`.

/** @typedef {{ name: string, links: Partial<Record<LinkKind, string>> }} ArtistMeta */
/** @typedef {'website'|'spotify'|'bandcamp'|'soundcloud'|'youtube'|'instagram'|'facebook'|'apple'} LinkKind */

/** @type {Record<string, ArtistMeta>} */
export const ARTISTS = {
  apzx: {
    name: "APZX",
    links: {
      soundcloud: "https://soundcloud.com/apzx",
      website: "https://ocremix.org/artist/14374/apzx",
    },
  },
  // Cambridge-MT credited ronnyboer.de/araujo — that site is gone.
  // Appears to be guitarist Ronny Boer's Araujo trio (Germany); no live link found.
  araujo: {
    name: "araujo",
    links: {},
  },
  "daimon b": {
    name: "daimon b",
    links: {
      spotify: "https://open.spotify.com/artist/7GDGfxl72ltqscJcGJEkyV",
      bandcamp: "https://daimonb.bandcamp.com/",
      apple: "https://music.apple.com/us/artist/daimon-b/1650156147",
      youtube: "https://www.youtube.com/channel/UC1UuIVYerimNI-a-57uVtiQ",
      instagram: "https://www.instagram.com/dauma.bagda/",
      facebook: "https://www.facebook.com/daimonbmusic",
    },
  },
  eg: {
    name: "eddie garrido",
    links: {
      website: "https://eddie-g.com/",
      spotify: "https://open.spotify.com/artist/2kFrjCW9nYFwjrgHhC8Gt2",
      bandcamp: "https://eddiegarridomusic.bandcamp.com/",
      instagram: "https://www.instagram.com/edgaba/",
    },
  },
  mistrusted: {
    name: "mistrusted",
    links: {
      spotify: "https://open.spotify.com/artist/52PIS7xBfYeDJkSc5iKLwS",
      bandcamp: "https://mistrusted.bandcamp.com/",
      instagram: "https://www.instagram.com/mistrusted_rock/",
      facebook: "https://www.facebook.com/mistrustedrock/",
    },
  },
};

const LINK_ORDER = [
  "spotify",
  "bandcamp",
  "soundcloud",
  "apple",
  "youtube",
  "instagram",
  "facebook",
  "website",
];

const LINK_LABELS = {
  website: "Website",
  spotify: "Spotify",
  bandcamp: "Bandcamp",
  soundcloud: "SoundCloud",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  apple: "Apple Music",
};

// Compact monochrome icons (24×24 viewBox).
const ICONS = {
  spotify: `<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.6 14.4c-.2.3-.5.4-.8.2-2.2-1.3-5-1.6-8.3-.9-.3.1-.6-.1-.7-.4-.1-.3.1-.6.4-.7 3.6-.8 6.7-.4 9.2 1 .3.2.4.5.2.8Zm1.1-2.5c-.2.4-.7.5-1 .3-2.5-1.5-6.4-2-9.4-1.1-.4.1-.8-.1-.9-.5-.1-.4.1-.8.5-.9 3.4-1 7.7-.5 10.6 1.2.3.2.4.7.2 1Zm.1-2.6C14.7 9.4 9.3 9.2 6.4 10.1c-.5.1-1-.1-1.2-.6-.1-.5.1-1 .6-1.2 3.4-1 9.4-.8 13.1 1.3.4.3.6.8.3 1.2-.2.4-.8.6-1.2.3Z"/>`,
  bandcamp: `<path d="M2 18.5 8.2 5.5h13.8L16 18.5H2Z"/>`,
  soundcloud: `<path d="M3.2 11.2v5.1h.9v-5.1H3.2Zm1.8-1.6v6.7h.9V9.6H5Zm1.8.9v5.8h.9v-5.8H6.8Zm1.8-2.3v8.1h.9V8.2H8.6Zm1.8 1.1v7h.9v-7h-.9Zm1.7-.7C13.5 7.2 15.2 6 17.3 6c2.4 0 4.4 1.7 4.7 4 .9.3 1.5 1.2 1.5 2.2 0 1.3-1.1 2.4-2.4 2.4H12.1V8.6Z"/>`,
  youtube: `<path d="M22.5 7.2a2.8 2.8 0 0 0-2-2C18.7 4.8 12 4.8 12 4.8s-6.7 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1.2 12a29 29 0 0 0 .3 4.8 2.8 2.8 0 0 0 2 2c1.8.4 8.5.4 8.5.4s6.7 0 8.5-.4a2.8 2.8 0 0 0 2-2 29 29 0 0 0 .3-4.8 29 29 0 0 0-.3-4.8ZM10 15.2V8.8l5.5 3.2L10 15.2Z"/>`,
  instagram: `<path d="M12 7.2A4.8 4.8 0 1 0 12 16.8 4.8 4.8 0 0 0 12 7.2Zm0 7.9A3.1 3.1 0 1 1 12 8.9a3.1 3.1 0 0 1 0 6.2Zm6.1-8.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0Zm3.1 1.1c-.1-1.5-.4-2.8-1.5-3.9S17.2 2.1 15.7 2 9.3 1.9 7.8 2.1C6.3 2.2 5 2.5 3.9 3.6 2.8 4.7 2.5 6 2.4 7.5 2.2 9 2.2 9.8 2.2 12s0 3 .2 4.5c.1 1.5.4 2.8 1.5 3.9s2.4 1.4 3.9 1.5c1.5.2 2.3.2 4.5.2s3 0 4.5-.2c1.5-.1 2.8-.4 3.9-1.5s1.4-2.4 1.5-3.9c.2-1.5.2-2.3.2-4.5s0-3-.2-4.5Zm-1.9 8.8a3.4 3.4 0 0 1-1.9 1.9c-1.3.5-4.4.4-5.9.4s-4.6.1-5.9-.4a3.4 3.4 0 0 1-1.9-1.9c-.5-1.3-.4-4.4-.4-5.9s-.1-4.6.4-5.9a3.4 3.4 0 0 1 1.9-1.9c1.3-.5 4.4-.4 5.9-.4s4.6-.1 5.9.4a3.4 3.4 0 0 1 1.9 1.9c.5 1.3.4 4.4.4 5.9s.1 4.6-.4 5.9Z"/>`,
  facebook: `<path d="M14 8.2h2.7V5H14c-2.5 0-4.2 1.9-4.2 4.5V12H7.2v3.2h2.6V22h3.4v-6.8h2.8l.5-3.2h-3.3V9.7c0-.8.4-1.5 1.5-1.5Z"/>`,
  apple: `<path d="M18.7 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.9-3.5.9-.7 0-1.9-.8-3.1-.8-1.6 0-3.1 1-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.6.8 1.1 1.7 2.4 3 2.4 1.2 0 1.6-.8 3.1-.8s1.8.8 3.1.8 2.1-1.2 2.9-2.3c.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.7-3.9Zm-2.5-7.4c.6-.8 1.1-1.9.9-3-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.9-.9 3 1 .1 2-.5 2.6-1.4Z"/>`,
  website: `<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm7.4 9h-3.1a15 15 0 0 0-1.3-5.2A8 8 0 0 1 19.4 11ZM12 4c.9 0 2.2 1.8 2.9 5H9.1C9.8 5.8 11.1 4 12 4ZM4.6 13h3.1a15 15 0 0 0 1.3 5.2A8 8 0 0 1 4.6 13Zm3.1-2H4.6a8 8 0 0 1 4.4-5.2A15 15 0 0 0 7.7 11Zm1.4 2h5.8c-.7 3.2-2 5-2.9 5s-2.2-1.8-2.9-5Zm5.8-2H9.1c.7-3.2 2-5 2.9-5s2.2 1.8 2.9 5Zm.1 7.2A15 15 0 0 0 16.3 13h3.1a8 8 0 0 1-4.4 5.2Z"/>`,
};

/**
 * @param {string} title
 * @returns {{ name: string, track: string, linksHtml: string } | null}
 */
export function splitTitle(title) {
  const sep = " - ";
  const idx = title.indexOf(sep);
  if (idx === -1) return null;
  const slug = title.slice(0, idx);
  const track = title.slice(idx + sep.length);
  const meta = ARTISTS[slug.toLowerCase()];
  const name = meta?.name ?? slug;
  const links = meta?.links ?? {};
  const linksHtml = LINK_ORDER.filter((k) => links[k])
    .map((kind) => {
      const label = LINK_LABELS[kind];
      return `<a class="artist-link" href="${links[kind]}" target="_blank" rel="noopener noreferrer" aria-label="${name} on ${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg></a>`;
    })
    .join("");
  return { name, track, linksHtml };
}
