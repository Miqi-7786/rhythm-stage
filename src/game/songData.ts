import type { AlbumId, LyricCue, PhotoAsset, SongSection, SongTrack } from './types';

export const SONG_ARTIST = 'Hearts2Hearts';
export const HIHAT_SFX_SRC =
  '/assets/aistudio/Hihat_Samples_-_trevortjes___The_Repair_Caf__fcbea77b.mp3';
export const GREETING_AUDIO_SRC = '/assets/aistudio/h2h_greeting.mp3';

/**
 * All 41 Hearts2Hearts photos supplied by the user, accurately matched to their album/era.
 * Individual solo/portrait photos use concept/visual descriptions (no guessed member names).
 */
export const PHOTO_ASSETS: PhotoAsset[] = [
  // =========================================================
  // ICONIC HEART · 1st Japan Single (Magical Potion Concept) — 11 photos
  // =========================================================
  {
    id: 'group-starry',
    src: '/assets/aistudio/kpics-image_bf70d673.webp',
    title: 'Hearts2Hearts',
    subtitle: 'ICONIC HEART · Starry Heart Elixir',
    orientation: 'landscape',
    album: 'iconic-heart',
  },
  {
    id: 'group-stage',
    src: '/assets/aistudio/kpics-image__2__aed3477b.webp',
    title: 'Hearts2Hearts',
    subtitle: 'ICONIC HEART · Violet Aura Lineup',
    orientation: 'landscape',
    album: 'iconic-heart',
  },
  {
    id: 'group-cloud',
    src: '/assets/aistudio/kpics-image__1__0b3f1f1e.webp',
    title: 'Hearts2Hearts',
    subtitle: 'ICONIC HEART · Dreamy Horizon',
    orientation: 'landscape',
    album: 'iconic-heart',
  },
  {
    id: 'card-peach',
    src: '/assets/aistudio/kpics-image__7__60427757.webp',
    title: 'Peach Syrup of the Queen Bee',
    subtitle: 'ICONIC HEART · Hakuto 2 Hoajao',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-berry',
    src: '/assets/aistudio/kpics-image__9__ab1169e6.webp',
    title: 'Berry Soda of Alien Signals',
    subtitle: 'ICONIC HEART · Huckleberry 2 Holy Basil',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-honeydew',
    src: '/assets/aistudio/kpics-image__8__ec31199c.webp',
    title: 'Pretty Chaos Hot Sauce',
    subtitle: 'ICONIC HEART · Honeydew Melon 2 Harissa',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-habanero',
    src: '/assets/aistudio/kpics-image__6__ad5e72d2.webp',
    title: 'Habanero Drops of the Peanut Fairy',
    subtitle: 'ICONIC HEART · Hiyashi-Ame 2 Habanero',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-mint',
    src: '/assets/aistudio/kpics-image__4__434d984c.webp',
    title: 'Bling-Bling Mint Tea',
    subtitle: 'ICONIC HEART · Hoshigaki 2 Hakka',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-herb',
    src: '/assets/aistudio/kpics-image__10__286fbd54.webp',
    title: 'Fluffy Critter Herb Relaxer',
    subtitle: 'ICONIC HEART · Hazelnut 2 Herb Blossoms',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-hibiscus',
    src: '/assets/aistudio/kpics-image__5__d8ae15aa.webp',
    title: 'Midsummer Sunset Punch',
    subtitle: 'ICONIC HEART · Hibiscus 2 Hatsuka Daikon',
    orientation: 'portrait',
    album: 'iconic-heart',
  },
  {
    id: 'card-frozen',
    src: '/assets/aistudio/kpics-image__3__732ea5f1.webp',
    title: 'Honey of the Frozen Heart',
    subtitle: 'ICONIC HEART · Hachimitsu 2 Horseradish',
    orientation: 'portrait',
    album: 'iconic-heart',
  },

  // =========================================================
  // The Chase · Debut Single Album (Bedroom & Ice Cream Truck) — 4 photos
  // =========================================================
  {
    id: 'chase-bedroom',
    src: '/assets/aistudio/kpics-image__15__75e0d3e7.webp',
    title: 'Hearts2Hearts',
    subtitle: 'The Chase · Striped Blue Attic',
    orientation: 'landscape',
    album: 'the-chase',
  },
  {
    id: 'chase-truck',
    src: '/assets/aistudio/kpics-image__18__5217892a.webp',
    title: 'Hearts2Hearts',
    subtitle: 'The Chase · Sweet Soft Ice Cream',
    orientation: 'landscape',
    album: 'the-chase',
  },
  {
    id: 'chase-kitchen',
    src: '/assets/aistudio/kpics-image__17__232f0858.webp',
    title: 'Hearts2Hearts',
    subtitle: 'The Chase · Sunlit Room',
    orientation: 'landscape',
    album: 'the-chase',
  },
  {
    id: 'chase-circle',
    src: '/assets/aistudio/kpics-image__16__ac9332d3.webp',
    title: 'Dreamy Circle',
    subtitle: 'The Chase · Top-Down Concept',
    orientation: 'portrait',
    album: 'the-chase',
  },

  // =========================================================
  // FOCUS · 1st Mini Album (Blue Hardcover Notebook Concept) — 4 photos
  // =========================================================
  {
    id: 'focus-book',
    src: '/assets/aistudio/kpics-image__11__80cb3d1d.webp',
    title: 'Hearts2Hearts',
    subtitle: 'FOCUS · Pastel Satin Photobook',
    orientation: 'landscape',
    album: 'focus',
    cropBorder: true,
  },
  {
    id: 'focus-split',
    src: '/assets/aistudio/kpics-image__12__11124a4d.webp',
    title: 'Hearts2Hearts',
    subtitle: 'FOCUS · White & Pink Split',
    orientation: 'landscape',
    album: 'focus',
    cropBorder: true,
  },
  {
    id: 'focus-shell',
    src: '/assets/aistudio/kpics-image__13__f7ad4a57.webp',
    title: 'Blue Heart Shell',
    subtitle: 'FOCUS · Duo Photobook Spread',
    orientation: 'landscape',
    album: 'focus',
    cropBorder: true,
  },
  {
    id: 'focus-chibi',
    src: '/assets/aistudio/kpics-image__14__d298b8a4.webp',
    title: 'H2H Love+Hate Page',
    subtitle: 'FOCUS · Lined Paper Teaser',
    orientation: 'landscape',
    album: 'focus',
    cropBorder: true,
  },

  // =========================================================
  // RUDE! · Digital Single (White/Red Ribbon & Garden of RUDE!) — 12 photos
  // =========================================================
  {
    id: 'rude-group-blue',
    src: '/assets/aistudio/kpics-image__19__75068799.webp',
    title: 'Hearts2Hearts',
    subtitle: 'RUDE! · White & Red Ribbon',
    orientation: 'landscape',
    album: 'rude',
  },
  {
    id: 'rude-garden-phone',
    src: '/assets/aistudio/kpics-image__30__ffa2458b.webp',
    title: 'Hearts2Hearts',
    subtitle: 'RUDE! · Blue Phone Booth Garden',
    orientation: 'landscape',
    album: 'rude',
  },
  {
    id: 'rude-bench',
    src: '/assets/aistudio/kpics-image__20__c005ab67.webp',
    title: 'Blue Bench Lineup',
    subtitle: 'RUDE! · Group Studio Cut',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-garden-high',
    src: '/assets/aistudio/kpics-image__29__f0f4bd6c.webp',
    title: 'Garden High-Angle',
    subtitle: 'RUDE! · Sunny Grass Group',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-yellow',
    src: '/assets/aistudio/kpics-image__21__bd95c55e.webp',
    title: 'Red Bow Cut',
    subtitle: 'RUDE! · Yellow Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-ponytail',
    src: '/assets/aistudio/kpics-image__22__5cc58d90.webp',
    title: 'Crimson Heart Cut',
    subtitle: 'RUDE! · Red Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-closeup',
    src: '/assets/aistudio/kpics-image__23__69f415ce.webp',
    title: 'Red Heart Puff Top',
    subtitle: 'RUDE! · Sky Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-flower',
    src: '/assets/aistudio/kpics-image__24__919b4b5d.webp',
    title: '3D Flower Cut',
    subtitle: 'RUDE! · Sky Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-pixel',
    src: '/assets/aistudio/kpics-image__25__b17a5225.webp',
    title: 'Pixel Heart Cut',
    subtitle: 'RUDE! · Sky Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-bonnet',
    src: '/assets/aistudio/kpics-image__26__5fe55d95.webp',
    title: 'Knit Bonnet Cut',
    subtitle: 'RUDE! · Red Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-ribbon',
    src: '/assets/aistudio/kpics-image__27__9e8ce478.webp',
    title: 'Red Waist Ribbon',
    subtitle: 'RUDE! · Sky Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },
  {
    id: 'rude-card-scarf',
    src: '/assets/aistudio/kpics-image__28__4bcd7c16.webp',
    title: 'Floral Headscarf Cut',
    subtitle: 'RUDE! · Red Studio Card',
    orientation: 'portrait',
    album: 'rude',
  },

  // =========================================================
  // Lemon Tang · 2nd Mini Album (Sailor Lemon & Summer Street) — 10 photos
  // =========================================================
  {
    id: 'lemon-sailor-group',
    src: '/assets/aistudio/kpics-image__37__0d8963d8.webp',
    title: 'Hearts2Hearts',
    subtitle: 'Lemon Tang · Navy Sailor Lineup',
    orientation: 'landscape',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-street-group',
    src: '/assets/aistudio/kpics-image__31__93f962a4.webp',
    title: 'Hearts2Hearts',
    subtitle: 'Lemon Tang · Palm Sun Street',
    orientation: 'landscape',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-storefront',
    src: '/assets/aistudio/kpics-image__32__564b0368.webp',
    title: 'Hearts2Hearts',
    subtitle: 'Lemon Tang · Blue Storefront',
    orientation: 'landscape',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-duo-palm',
    src: '/assets/aistudio/kpics-image__33__b5a7e6c7.webp',
    title: 'Lemon Sun Duo',
    subtitle: 'Lemon Tang · Outdoor Concept',
    orientation: 'landscape',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-heart',
    src: '/assets/aistudio/kpics-image__38__8bd60656.webp',
    title: 'Lemon Heart Sailor',
    subtitle: 'Lemon Tang · Group Concept',
    orientation: 'portrait',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-sign',
    src: '/assets/aistudio/kpics-image__36__94aefe2b.webp',
    title: 'WE NEED LEMON TANG',
    subtitle: 'Lemon Tang · Crosswalk Teaser',
    orientation: 'portrait',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-sailor-lavender',
    src: '/assets/aistudio/kpics-image__39__e1a31fb7.webp',
    title: 'Denim Sailor Cut',
    subtitle: 'Lemon Tang · Lavender Streak',
    orientation: 'portrait',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-sailor-wink',
    src: '/assets/aistudio/kpics-image__40__e9d799c4.webp',
    title: 'Denim Sailor Wink',
    subtitle: 'Lemon Tang · Sailor Concept',
    orientation: 'portrait',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-pastel-wink',
    src: '/assets/aistudio/kpics-image__34__780fb09c.webp',
    title: 'Pastel Street Wink',
    subtitle: 'Lemon Tang · Summer Teaser',
    orientation: 'portrait',
    album: 'lemon-tang',
  },
  {
    id: 'lemon-parking',
    src: '/assets/aistudio/kpics-image__35__b6736605.webp',
    title: 'Sunny Street Pose',
    subtitle: 'Lemon Tang · Summer Teaser',
    orientation: 'portrait',
    album: 'lemon-tang',
  },
];

export const GROUP_PHOTOS = PHOTO_ASSETS.filter((p) => p.orientation === 'landscape');
export const PORTRAIT_PHOTOS = PHOTO_ASSETS.filter((p) => p.orientation === 'portrait');

export function getPhotoById(id: string): PhotoAsset {
  return PHOTO_ASSETS.find((p) => p.id === id) ?? GROUP_PHOTOS[0];
}

/**
 * Returns landscape backdrop pool and side-card pool strictly belonging to the given album.
 * If an album has no portrait photos (e.g., FOCUS photobook spreads), side cards reuse
 * that same album's photos so visuals always stay era-consistent.
 */
export function getPhotosForAlbum(album: AlbumId): {
  groups: PhotoAsset[];
  cards: PhotoAsset[];
  all: PhotoAsset[];
} {
  const all = PHOTO_ASSETS.filter((p) => p.album === album);
  const albumGroups = all.filter((p) => p.orientation === 'landscape');
  const albumCards = all.filter((p) => p.orientation === 'portrait');
  return {
    groups: albumGroups.length > 0 ? albumGroups : all.length > 0 ? all : GROUP_PHOTOS,
    cards: albumCards.length > 0 ? albumCards : all.length > 0 ? all : PORTRAIT_PHOTOS,
    all: all.length > 0 ? all : PHOTO_ASSETS,
  };
}

/** Iconic Heart hand-measured sections & lyrics. */
const ICONIC_HEART_SECTIONS: SongSection[] = [
  { id: 'intro', label: 'Intro', startBar: 0, endBar: 2, energy: 0.4, mode: 'group' },
  { id: 'drop', label: 'Opening Drop', startBar: 2, endBar: 10, energy: 0.92, mode: 'group' },
  { id: 'verse1', label: 'Verse 1', startBar: 10, endBar: 18, energy: 0.68, mode: 'cards' },
  { id: 'pre1', label: 'Pre-Chorus 1', startBar: 18, endBar: 26, energy: 0.78, mode: 'cards' },
  { id: 'build1', label: 'Build-Up', startBar: 26, endBar: 34, energy: 0.82, mode: 'cards' },
  { id: 'chorus1', label: 'Chorus 1', startBar: 34, endBar: 50, energy: 0.98, mode: 'group' },
  { id: 'verse2', label: 'Verse 2', startBar: 50, endBar: 58, energy: 0.76, mode: 'cards' },
  { id: 'build2', label: 'Pre-Chorus 2', startBar: 58, endBar: 66, energy: 0.82, mode: 'cards' },
  { id: 'chorus2', label: 'Chorus 2', startBar: 66, endBar: 82, energy: 0.98, mode: 'group' },
  { id: 'bridge', label: 'Bridge', startBar: 82, endBar: 96, energy: 0.64, mode: 'cards' },
  { id: 'final', label: 'Final Chorus', startBar: 96, endBar: 112, energy: 1.0, mode: 'group' },
  { id: 'outro', label: 'Outro', startBar: 112, endBar: 119, energy: 0.35, mode: 'group' },
];

const ICONIC_HEART_LYRICS: LyricCue[] = [
  { timeMs: 140, endMs: 2600, text: 'Wow, so cool', accent: true },
  { timeMs: 3340, endMs: 9600, text: 'Break it down, break it down', accent: true },
  { timeMs: 16140, endMs: 20500, text: 'How you feeling? Bouncy, bouncy' },
  { timeMs: 20500, endMs: 25600, text: 'Kirakira tobimawaru achikochi' },
  { timeMs: 28940, endMs: 35300, text: 'Fuzakeatte chikazuku' },
  { timeMs: 35300, endMs: 41600, text: 'My burning heart and it’s got a feeling like...' },
  { timeMs: 41740, endMs: 47800, text: 'Chiisai uchū hirogatteku' },
  { timeMs: 48200, endMs: 54300, text: 'Are you ready? Wanna fly away', accent: true },
  { timeMs: 54540, endMs: 60800, text: 'Come as you are, tobidasaou' },
  { timeMs: 64140, endMs: 67200, text: 'Kanjiru ICONIC HEART', accent: true },
  { timeMs: 67340, endMs: 73600, text: 'Iconic heart · Atsuku kanjite', accent: true },
  { timeMs: 73740, endMs: 79800, text: 'We are ICONIC HEART', accent: true },
  { timeMs: 80140, endMs: 86400, text: 'I keep it cooler · And we go high' },
  { timeMs: 86540, endMs: 92800, text: 'Bright, bright, everything shine' },
  { timeMs: 99340, endMs: 105500, text: 'Come on boom boom, wanna fly away', accent: true },
  { timeMs: 105740, endMs: 112000, text: 'Come as you are, tobidasaou' },
  { timeMs: 115340, endMs: 121600, text: 'Kanjiru ICONIC HEART', accent: true },
  { timeMs: 121740, endMs: 130800, text: 'We are ICONIC HEART', accent: true },
  { timeMs: 131340, endMs: 141000, text: 'Kanjite mite ima yori motto' },
  { timeMs: 141000, endMs: 152500, text: 'I wanna dive in, I want you...', accent: true },
  { timeMs: 153740, endMs: 162000, text: 'Come as you are · Hajikeru you ni', accent: true },
  { timeMs: 166540, endMs: 179000, text: 'We are ICONIC HEART', accent: true },
];

/** Utility to turn measured energy breakpoints into clean musical sections. */
function makeSectionsFromBars(
  totalBars: number,
  energyByFrac: { frac: number; id: string; label: string; energy: number; mode: 'group' | 'cards' }[]
): SongSection[] {
  const sections: SongSection[] = [];
  for (let i = 0; i < energyByFrac.length; i++) {
    const cur = energyByFrac[i];
    const nextFrac = energyByFrac[i + 1]?.frac ?? 1;
    const startBar = Math.round(cur.frac * totalBars);
    const endBar = Math.max(startBar + 1, Math.round(nextFrac * totalBars));
    sections.push({
      id: cur.id,
      label: cur.label,
      startBar,
      endBar,
      energy: cur.energy,
      mode: cur.mode,
    });
  }
  return sections;
}

/** Complete 17-song Hearts2Hearts playlist with waveform-verified BPM, phase, and album-matched visuals. */
export const SONGS: SongTrack[] = [
  {
    id: 'iconic-heart',
    title: 'ICONIC HEART',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_ICONIC_HEART_Easy_Lyrics_-_Lemonade_e7fb0c06.mp3',
    bpm: 150,
    firstBeatMs: 150,
    durationMs: 189144,
    previewStartMs: 64140,
    previewDurationMs: 22000,
    coverPhotoId: 'group-starry',
    album: 'iconic-heart',
    albumLabel: 'ICONIC HEART · 1st JP Single',
    accentColor: '#38bdf8',
    vibe: 'Energetic Jersey Club',
    sections: ICONIC_HEART_SECTIONS,
    lyrics: ICONIC_HEART_LYRICS,
  },
  {
    id: 'the-chase',
    title: 'The Chase',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_The_Chase__320_kbps__1e658c28.mp3',
    bpm: 126,
    firstBeatMs: 151,
    durationMs: 178939,
    previewStartMs: 116341,
    previewDurationMs: 22000,
    coverPhotoId: 'chase-bedroom',
    album: 'the-chase',
    albumLabel: 'The Chase · 1st Single',
    accentColor: '#a5b4fc',
    vibe: 'Dreamy Synth Pop',
    sections: makeSectionsFromBars(Math.floor((178939 - 151) / ((60000 / 126) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.65, mode: 'group' },
      { frac: 0.14, id: 'verse1', label: 'Verse 1', energy: 0.8, mode: 'cards' },
      { frac: 0.25, id: 'chorus1', label: 'Chorus 1', energy: 0.92, mode: 'group' },
      { frac: 0.42, id: 'verse2', label: 'Verse 2', energy: 0.82, mode: 'cards' },
      { frac: 0.56, id: 'build2', label: 'Pre-Chorus', energy: 0.88, mode: 'cards' },
      { frac: 0.66, id: 'chorus2', label: 'Chorus 2', energy: 0.98, mode: 'group' },
      { frac: 0.81, id: 'bridge', label: 'Bridge', energy: 0.78, mode: 'cards' },
      { frac: 0.89, id: 'final', label: 'Final Chorus', energy: 0.96, mode: 'group' },
      { frac: 0.96, id: 'outro', label: 'Outro', energy: 0.65, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'style',
    title: 'STYLE',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_STYLE__320_kbps__d45836b2.mp3',
    bpm: 127,
    firstBeatMs: 129,
    durationMs: 209711,
    previewStartMs: 132412,
    previewDurationMs: 22000,
    coverPhotoId: 'focus-split',
    album: 'focus',
    albumLabel: 'FOCUS · STYLE',
    accentColor: '#22d3ee',
    vibe: 'Upbeat Sparkling Pop',
    sections: makeSectionsFromBars(Math.floor((209711 - 129) / ((60000 / 127) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.35, mode: 'group' },
      { frac: 0.11, id: 'verse1', label: 'Verse 1', energy: 0.78, mode: 'cards' },
      { frac: 0.21, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.66, mode: 'cards' },
      { frac: 0.28, id: 'chorus1', label: 'Chorus 1', energy: 0.92, mode: 'group' },
      { frac: 0.41, id: 'verse2', label: 'Verse 2', energy: 0.56, mode: 'cards' },
      { frac: 0.5, id: 'build2', label: 'Pre-Chorus 2', energy: 0.86, mode: 'cards' },
      { frac: 0.62, id: 'chorus2', label: 'Chorus 2', energy: 0.94, mode: 'group' },
      { frac: 0.77, id: 'bridge', label: 'Bridge', energy: 0.62, mode: 'cards' },
      { frac: 0.86, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.96, id: 'outro', label: 'Outro', energy: 0.65, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'apple-pie',
    title: 'Apple Pie',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Apple_Pie__321_kbps__ddd7da70.mp3',
    bpm: 110,
    firstBeatMs: 157,
    durationMs: 186305,
    previewStartMs: 61248,
    previewDurationMs: 22000,
    coverPhotoId: 'focus-shell',
    album: 'focus',
    albumLabel: 'FOCUS · 1st Mini Album',
    accentColor: '#7dd3fc',
    vibe: 'Sweet Groovy Bounce',
    sections: makeSectionsFromBars(Math.floor((186305 - 157) / ((60000 / 110) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.45, mode: 'group' },
      { frac: 0.07, id: 'drop', label: 'Hook Intro', energy: 0.95, mode: 'group' },
      { frac: 0.16, id: 'verse1', label: 'Verse 1', energy: 0.82, mode: 'cards' },
      { frac: 0.27, id: 'chorus1', label: 'Chorus 1', energy: 0.95, mode: 'group' },
      { frac: 0.47, id: 'verse2', label: 'Verse 2', energy: 0.78, mode: 'cards' },
      { frac: 0.6, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.78, id: 'bridge', label: 'Bridge', energy: 0.76, mode: 'cards' },
      { frac: 0.85, id: 'final', label: 'Final Chorus', energy: 0.96, mode: 'group' },
      { frac: 0.95, id: 'outro', label: 'Outro', energy: 0.55, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'blue-moon',
    title: 'Blue Moon',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Blue_Moon__321_kbps__9d3d60d3.mp3',
    bpm: 95,
    firstBeatMs: 468,
    durationMs: 177502,
    previewStartMs: 93942,
    previewDurationMs: 22000,
    coverPhotoId: 'focus-book',
    album: 'focus',
    albumLabel: 'FOCUS · 1st Mini Album',
    accentColor: '#93c5fd',
    vibe: 'Silky R&B Glow',
    sections: makeSectionsFromBars(Math.floor((177502 - 468) / ((60000 / 95) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.35, mode: 'group' },
      { frac: 0.09, id: 'verse1', label: 'Verse 1', energy: 0.76, mode: 'cards' },
      { frac: 0.25, id: 'chorus1', label: 'Chorus 1', energy: 0.92, mode: 'group' },
      { frac: 0.42, id: 'verse2', label: 'Verse 2', energy: 0.82, mode: 'cards' },
      { frac: 0.53, id: 'chorus2', label: 'Chorus 2', energy: 0.95, mode: 'group' },
      { frac: 0.65, id: 'bridge', label: 'Bridge', energy: 0.56, mode: 'cards' },
      { frac: 0.76, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.89, id: 'outro', label: 'Outro', energy: 0.45, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'butterflies',
    title: 'Butterflies',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Butterflies__320_kbps__77b7ac41.mp3',
    bpm: 88,
    firstBeatMs: 133,
    durationMs: 177267,
    previewStartMs: 98315,
    previewDurationMs: 22000,
    coverPhotoId: 'chase-truck',
    album: 'the-chase',
    albumLabel: 'The Chase · 1st Single',
    accentColor: '#e0f2fe',
    vibe: 'Airy Emotional Pop',
    sections: makeSectionsFromBars(Math.floor((177267 - 133) / ((60000 / 88) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.36, mode: 'group' },
      { frac: 0.06, id: 'verse1', label: 'Verse 1', energy: 0.86, mode: 'cards' },
      { frac: 0.2, id: 'pre1', label: 'Pre-Chorus', energy: 0.55, mode: 'cards' },
      { frac: 0.26, id: 'chorus1', label: 'Chorus 1', energy: 0.95, mode: 'group' },
      { frac: 0.38, id: 'verse2', label: 'Verse 2', energy: 0.75, mode: 'cards' },
      { frac: 0.53, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.68, id: 'bridge', label: 'Bridge', energy: 0.55, mode: 'cards' },
      { frac: 0.79, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.92, id: 'outro', label: 'Outro', energy: 0.32, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'focus',
    title: 'FOCUS',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_FOCUS__321_kbps__b4eb06d5.mp3',
    bpm: 130,
    firstBeatMs: 151,
    durationMs: 177084,
    previewStartMs: 120000,
    previewDurationMs: 22000,
    coverPhotoId: 'focus-book',
    album: 'focus',
    albumLabel: 'FOCUS · 1st Mini Album',
    accentColor: '#38bdf8',
    vibe: 'Sleek House Pulse',
    sections: makeSectionsFromBars(Math.floor((177084 - 151) / ((60000 / 130) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.42, mode: 'group' },
      { frac: 0.14, id: 'chorus1', label: 'Chorus 1', energy: 0.96, mode: 'group' },
      { frac: 0.31, id: 'verse1', label: 'Verse 1', energy: 0.62, mode: 'cards' },
      { frac: 0.35, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.88, mode: 'cards' },
      { frac: 0.48, id: 'verse2', label: 'Verse 2', energy: 0.58, mode: 'cards' },
      { frac: 0.51, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.65, id: 'build2', label: 'Break', energy: 0.6, mode: 'cards' },
      { frac: 0.68, id: 'final', label: 'Dance Break', energy: 0.98, mode: 'group' },
      { frac: 0.82, id: 'bridge', label: 'Bridge', energy: 0.56, mode: 'cards' },
      { frac: 0.9, id: 'outro', label: 'Final Chorus', energy: 0.94, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'rude',
    title: 'RUDE!',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_RUDE___321_kbps__7c45b71e.mp3',
    bpm: 128,
    firstBeatMs: 370,
    durationMs: 200046,
    previewStartMs: 110995,
    previewDurationMs: 22000,
    coverPhotoId: 'rude-group-blue',
    album: 'rude',
    albumLabel: 'RUDE! · Digital Single',
    accentColor: '#f472b6',
    vibe: 'Bold Electro Attitude',
    sections: makeSectionsFromBars(Math.floor((200046 - 370) / ((60000 / 128) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.46, mode: 'group' },
      { frac: 0.15, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.78, mode: 'cards' },
      { frac: 0.23, id: 'verse1', label: 'Break', energy: 0.54, mode: 'cards' },
      { frac: 0.28, id: 'chorus1', label: 'Chorus 1', energy: 0.92, mode: 'group' },
      { frac: 0.38, id: 'verse2', label: 'Verse 2', energy: 0.74, mode: 'cards' },
      { frac: 0.53, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.68, id: 'bridge', label: 'Bridge', energy: 0.7, mode: 'cards' },
      { frac: 0.75, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.97, id: 'outro', label: 'Outro', energy: 0.48, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'secret-recipe',
    title: 'Secret Recipe',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Secret_Recipe__321_kbps__0358d2dc.mp3',
    bpm: 106,
    firstBeatMs: 105,
    durationMs: 171050,
    previewStartMs: 125000,
    previewDurationMs: 22000,
    coverPhotoId: 'lemon-storefront',
    album: 'lemon-tang',
    albumLabel: 'Lemon Tang · 2nd Mini Album',
    accentColor: '#67e8f9',
    vibe: 'Playful Bouncy Pop',
    sections: makeSectionsFromBars(Math.floor((171050 - 105) / ((60000 / 106) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.48, mode: 'group' },
      { frac: 0.06, id: 'drop', label: 'Hook Intro', energy: 0.92, mode: 'group' },
      { frac: 0.15, id: 'verse1', label: 'Verse 1', energy: 0.56, mode: 'cards' },
      { frac: 0.26, id: 'chorus1', label: 'Chorus 1', energy: 0.94, mode: 'group' },
      { frac: 0.35, id: 'verse2', label: 'Verse 2', energy: 0.78, mode: 'cards' },
      { frac: 0.56, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.64, id: 'bridge', label: 'Pre-Chorus', energy: 0.82, mode: 'cards' },
      { frac: 0.73, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.88, id: 'outro', label: 'Outro', energy: 0.48, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'pretty-please',
    title: 'Pretty Please',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Pretty_Please__321_kbps__07ee1ea0.mp3',
    bpm: 102,
    firstBeatMs: 447,
    durationMs: 204356,
    previewStartMs: 115741,
    previewDurationMs: 22000,
    coverPhotoId: 'focus-chibi',
    album: 'focus',
    albumLabel: 'FOCUS · Pre-Release',
    accentColor: '#c4b5fd',
    vibe: 'Shimmering Midtempo Pop',
    sections: makeSectionsFromBars(Math.floor((204356 - 447) / ((60000 / 102) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.38, mode: 'group' },
      { frac: 0.07, id: 'verse1', label: 'Verse 1', energy: 0.62, mode: 'cards' },
      { frac: 0.17, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.82, mode: 'cards' },
      { frac: 0.27, id: 'build1', label: 'Break', energy: 0.58, mode: 'cards' },
      { frac: 0.32, id: 'chorus1', label: 'Chorus 1', energy: 0.92, mode: 'group' },
      { frac: 0.51, id: 'verse2', label: 'Verse 2', energy: 0.82, mode: 'cards' },
      { frac: 0.56, id: 'chorus2', label: 'Chorus 2', energy: 0.94, mode: 'group' },
      { frac: 0.69, id: 'bridge', label: 'Bridge', energy: 0.86, mode: 'cards' },
      { frac: 0.76, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.97, id: 'outro', label: 'Outro', energy: 0.75, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'flutter',
    title: 'Flutter',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Flutter__321_kbps__b257a79e.mp3',
    bpm: 95,
    firstBeatMs: 150,
    durationMs: 185287,
    previewStartMs: 48432,
    previewDurationMs: 22000,
    coverPhotoId: 'focus-split',
    album: 'focus',
    albumLabel: 'FOCUS · 1st Mini Album',
    accentColor: '#7dd3fc',
    vibe: 'Dreamy R&B Groove',
    sections: makeSectionsFromBars(Math.floor((185287 - 150) / ((60000 / 95) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.3, mode: 'group' },
      { frac: 0.05, id: 'drop', label: 'Opening Hook', energy: 0.9, mode: 'group' },
      { frac: 0.16, id: 'verse1', label: 'Verse 1', energy: 0.68, mode: 'cards' },
      { frac: 0.27, id: 'chorus1', label: 'Chorus 1', energy: 0.94, mode: 'group' },
      { frac: 0.38, id: 'build1', label: 'Break', energy: 0.52, mode: 'cards' },
      { frac: 0.43, id: 'verse2', label: 'Verse 2', energy: 0.76, mode: 'cards' },
      { frac: 0.54, id: 'pre1', label: 'Pre-Chorus', energy: 0.68, mode: 'cards' },
      { frac: 0.62, id: 'chorus2', label: 'Chorus 2', energy: 0.94, mode: 'group' },
      { frac: 0.76, id: 'bridge', label: 'Bridge', energy: 0.76, mode: 'cards' },
      { frac: 0.81, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.97, id: 'outro', label: 'Outro', energy: 0.55, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'baby-steps',
    title: 'Baby Steps',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-________Baby_Steps___321_kbps__e0d2ea0b.mp3',
    bpm: 88.5,
    firstBeatMs: 601,
    durationMs: 171050,
    previewStartMs: 92470,
    previewDurationMs: 22000,
    coverPhotoId: 'lemon-street-group',
    album: 'lemon-tang',
    albumLabel: 'Lemon Tang · 2nd Mini Album',
    accentColor: '#f9a8d4',
    vibe: 'Sweet Bouncy R&B',
    sections: makeSectionsFromBars(Math.floor((171050 - 601) / ((60000 / 88.5) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.68, mode: 'group' },
      { frac: 0.07, id: 'verse1', label: 'Verse 1', energy: 0.48, mode: 'cards' },
      { frac: 0.17, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.78, mode: 'cards' },
      { frac: 0.25, id: 'chorus1', label: 'Chorus 1', energy: 0.96, mode: 'group' },
      { frac: 0.39, id: 'verse2', label: 'Verse 2', energy: 0.62, mode: 'cards' },
      { frac: 0.51, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.67, id: 'bridge', label: 'Bridge', energy: 0.52, mode: 'cards' },
      { frac: 0.74, id: 'pre2', label: 'Build-Up', energy: 0.84, mode: 'cards' },
      { frac: 0.85, id: 'final', label: 'Final Chorus', energy: 0.98, mode: 'group' },
      { frac: 0.95, id: 'outro', label: 'Outro', energy: 0.38, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: '15-love',
    title: '15-LOVE',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_15-LOVE__321_kbps__99a15cc6.mp3',
    bpm: 105,
    firstBeatMs: 7,
    durationMs: 155037,
    previewStartMs: 91469,
    previewDurationMs: 22000,
    coverPhotoId: 'lemon-sailor-group',
    album: 'lemon-tang',
    albumLabel: 'Lemon Tang · 2nd Mini Album',
    accentColor: '#67e8f9',
    vibe: 'Crisp Playful Groove',
    sections: makeSectionsFromBars(Math.floor((155037 - 7) / ((60000 / 105) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.6, mode: 'group' },
      { frac: 0.06, id: 'verse1', label: 'Verse 1', energy: 0.74, mode: 'cards' },
      { frac: 0.17, id: 'chorus1', label: 'Chorus 1', energy: 0.94, mode: 'group' },
      { frac: 0.25, id: 'verse2', label: 'Verse 2', energy: 0.78, mode: 'cards' },
      { frac: 0.37, id: 'pre1', label: 'Break', energy: 0.68, mode: 'cards' },
      { frac: 0.49, id: 'chorus2', label: 'Chorus 2', energy: 0.95, mode: 'group' },
      { frac: 0.67, id: 'final', label: 'Final Hook', energy: 0.99, mode: 'group' },
      { frac: 0.74, id: 'bridge', label: 'Bridge', energy: 0.48, mode: 'cards' },
      { frac: 0.81, id: 'chorus3', label: 'Final Chorus', energy: 0.92, mode: 'group' },
      { frac: 0.96, id: 'outro', label: 'Outro', energy: 0.4, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'lemon-tang',
    title: 'Lemon Tang',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Lemon_Tang__321_kbps__599b0d62.mp3',
    bpm: 125,
    firstBeatMs: 30,
    durationMs: 163030,
    previewStartMs: 42280,
    previewDurationMs: 22000,
    coverPhotoId: 'lemon-heart',
    album: 'lemon-tang',
    albumLabel: 'Lemon Tang · 2nd Mini Album',
    accentColor: '#fde047',
    vibe: 'Zesty Sparkling Pop',
    sections: makeSectionsFromBars(Math.floor((163030 - 30) / ((60000 / 125) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.64, mode: 'group' },
      { frac: 0.06, id: 'verse1', label: 'Verse 1', energy: 0.78, mode: 'cards' },
      { frac: 0.19, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.72, mode: 'cards' },
      { frac: 0.26, id: 'chorus1', label: 'Chorus 1', energy: 0.96, mode: 'group' },
      { frac: 0.36, id: 'verse2', label: 'Verse 2', energy: 0.74, mode: 'cards' },
      { frac: 0.48, id: 'pre2', label: 'Pre-Chorus 2', energy: 0.76, mode: 'cards' },
      { frac: 0.54, id: 'chorus2', label: 'Chorus 2', energy: 0.96, mode: 'group' },
      { frac: 0.66, id: 'bridge', label: 'Bridge', energy: 0.72, mode: 'cards' },
      { frac: 0.78, id: 'final', label: 'Final Chorus', energy: 1.0, mode: 'group' },
      { frac: 0.96, id: 'outro', label: 'Outro', energy: 0.55, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'moonride',
    title: 'Moonride',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Moonride__321_kbps__d12a2cae.mp3',
    bpm: 129,
    firstBeatMs: 155,
    durationMs: 176849,
    previewStartMs: 104318,
    previewDurationMs: 22000,
    coverPhotoId: 'group-cloud',
    album: 'iconic-heart',
    albumLabel: 'Moonride · Digital Single',
    accentColor: '#818cf8',
    vibe: 'Starlit Synth Drive',
    sections: makeSectionsFromBars(Math.floor((176849 - 155) / ((60000 / 129) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.35, mode: 'group' },
      { frac: 0.05, id: 'verse1', label: 'Verse 1', energy: 0.56, mode: 'cards' },
      { frac: 0.13, id: 'chorus1', label: 'Chorus 1', energy: 0.9, mode: 'group' },
      { frac: 0.24, id: 'drop', label: 'Hook Drop', energy: 0.96, mode: 'group' },
      { frac: 0.38, id: 'verse2', label: 'Verse 2', energy: 0.58, mode: 'cards' },
      { frac: 0.46, id: 'chorus2', label: 'Chorus 2', energy: 0.94, mode: 'group' },
      { frac: 0.59, id: 'final', label: 'Starlight Drop', energy: 0.98, mode: 'group' },
      { frac: 0.72, id: 'bridge', label: 'Bridge', energy: 0.62, mode: 'cards' },
      { frac: 0.83, id: 'chorus3', label: 'Final Chorus', energy: 0.94, mode: 'group' },
      { frac: 0.97, id: 'outro', label: 'Outro', energy: 0.38, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'candy-box-lover',
    title: 'Candy Box Lover',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Candy_Box_Lover__321_kbps__656109e5.mp3',
    bpm: 128,
    firstBeatMs: 343,
    durationMs: 178051,
    previewStartMs: 60343,
    previewDurationMs: 22000,
    coverPhotoId: 'rude-garden-phone',
    album: 'rude',
    albumLabel: 'Candy Box Lover · Single',
    accentColor: '#f472b6',
    vibe: 'Hyper Sweet Electro Pop',
    sections: makeSectionsFromBars(Math.floor((178051 - 343) / ((60000 / 128) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Intro', energy: 0.38, mode: 'group' },
      { frac: 0.04, id: 'drop', label: 'Opening Drop', energy: 0.92, mode: 'group' },
      { frac: 0.14, id: 'verse1', label: 'Verse 1', energy: 0.76, mode: 'cards' },
      { frac: 0.25, id: 'chorus1', label: 'Chorus 1', energy: 0.92, mode: 'group' },
      { frac: 0.4, id: 'pre1', label: 'Pre-Chorus', energy: 0.86, mode: 'cards' },
      { frac: 0.52, id: 'bridge', label: 'Break', energy: 0.54, mode: 'cards' },
      { frac: 0.59, id: 'chorus2', label: 'Chorus 2', energy: 0.92, mode: 'group' },
      { frac: 0.72, id: 'pre2', label: 'Build-Up', energy: 0.72, mode: 'cards' },
      { frac: 0.84, id: 'final', label: 'Final Chorus', energy: 0.98, mode: 'group' },
      { frac: 0.96, id: 'outro', label: 'Outro', energy: 0.4, mode: 'group' },
    ]),
    lyrics: [],
  },
  {
    id: 'next-chapter',
    title: 'Next Chapter',
    artist: SONG_ARTIST,
    audioSrc: '/assets/aistudio/Hearts2Hearts_-_Next_Chapter__321_kbps__d567c407.mp3',
    bpm: 133,
    firstBeatMs: 88,
    durationMs: 169038,
    previewStartMs: 47005,
    previewDurationMs: 22000,
    coverPhotoId: 'group-stage',
    album: 'iconic-heart',
    albumLabel: 'Next Chapter · Special Single',
    accentColor: '#38bdf8',
    vibe: 'Bright Future Pop',
    sections: makeSectionsFromBars(Math.floor((169038 - 88) / ((60000 / 133) * 4)), [
      { frac: 0.0, id: 'intro', label: 'Opening Drop', energy: 0.84, mode: 'group' },
      { frac: 0.09, id: 'verse1', label: 'Verse 1', energy: 0.54, mode: 'cards' },
      { frac: 0.19, id: 'pre1', label: 'Pre-Chorus 1', energy: 0.68, mode: 'cards' },
      { frac: 0.27, id: 'chorus1', label: 'Chorus 1', energy: 0.95, mode: 'group' },
      { frac: 0.43, id: 'verse2', label: 'Verse 2', energy: 0.56, mode: 'cards' },
      { frac: 0.52, id: 'pre2', label: 'Pre-Chorus 2', energy: 0.7, mode: 'cards' },
      { frac: 0.61, id: 'chorus2', label: 'Chorus 2', energy: 0.94, mode: 'group' },
      { frac: 0.77, id: 'bridge', label: 'Bridge', energy: 0.44, mode: 'cards' },
      { frac: 0.88, id: 'final', label: 'Final Chorus', energy: 0.99, mode: 'group' },
      { frac: 0.97, id: 'outro', label: 'Outro', energy: 0.52, mode: 'group' },
    ]),
    lyrics: [],
  },
];

export const DEFAULT_SONG = SONGS[0];

export function getSongById(id: string): SongTrack {
  return SONGS.find((s) => s.id === id) ?? SONGS[0];
}

export function getBeatMs(song: SongTrack): number {
  return 60000 / song.bpm;
}

export function songBarToMs(song: SongTrack, bar: number, beatOffset = 0): number {
  return song.firstBeatMs + (bar * 4 + beatOffset) * getBeatMs(song);
}

export function getSectionAtTime(song: SongTrack, timeMs: number): SongSection {
  const beatMs = getBeatMs(song);
  const bar = (timeMs - song.firstBeatMs) / (beatMs * 4);
  for (let i = song.sections.length - 1; i >= 0; i--) {
    if (bar >= song.sections[i].startBar) {
      return song.sections[i];
    }
  }
  return song.sections[0];
}

export function getLyricAtTime(song: SongTrack, timeMs: number): LyricCue | null {
  for (let i = 0; i < song.lyrics.length; i++) {
    const cue = song.lyrics[i];
    if (timeMs >= cue.timeMs && timeMs <= cue.endMs) {
      return cue;
    }
  }
  return null;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}
