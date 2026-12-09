import { keithCatalog, keithVideos } from './catalog.js';

const starter = {
  name: 'Keith Murray', tagline: 'The Legacy. The Music. The Culture.', accent: '#e5ac52',
  sections: ['From the Crates', 'Official Videos', 'Behind the Records', 'The Vault', 'Merch Store', 'Fan Community'],
  albums: keithCatalog,
  products: [
    { id: 'loops', title: 'Crate Sessions · Demo EP', kind: 'digital', price: 600, stock: 999, style: 1 },
    { id: 'tee', title: 'Record Store Tee', kind: 'merch', price: 3200, stock: 20, style: 2, sizes: 'S,M,L,XL' },
    { id: 'poster', title: 'The Legacy Print', kind: 'merch', price: 1800, stock: 12, style: 3 },
  ], videos: keithVideos, catalogVersion: 3, membership: false, fee: 10
};
const tracks = ['After Hours', 'Dust & Gold', 'Side B'].map((title, id) => ({ title, id, src: '/demo-' + id + '.wav' }));
const keithDemo = {
  id: 'get-lifted-demo', title: 'Get Lifted (Erick Sermon Remix)',
  artist: 'Keith Murray', src: '/get-lifted-demo.m4a',
};
const privateDemoAvailable = document.documentElement.dataset.privateDemo !== 'unavailable';
const publicDemo = {
  id: 'get-lifted-official', title: 'Get Lifted', artist: 'Keith Murray',
  embed: videoEmbed(keithVideos.find(video => video.id === 'official-lifted').url) + '&autoplay=1',
};
const primaryDemo = privateDemoAvailable ? keithDemo : publicDemo;
const demoTracks = () => tenantId === 'keith' ? [primaryDemo, ...tracks] : tracks;
const nav = [['', 'Home'], ['music', 'Music'], ['videos', 'Videos'], ['store', 'Music Store'], ['merch', 'Merch Store'], ['vault', 'The Vault'], ['library', 'My Library']];
const $ = (s) => document.querySelector(s);
const h = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
function newId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('mission101:' + key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => localStorage.setItem('mission101:' + key, JSON.stringify(value));
let tenants = read('tenants', { keith: starter });
// Upgrade older previews without dropping local albums, recordings, or merchandising edits.
const legacy = tenants.keith;
if (legacy && !legacy.catalogVersion) {
  const seeded = new Map(keithCatalog.map(album => [album.id, album]));
  legacy.albums = legacy.albums.map(existing => {
    const release = seeded.get(existing.id);
    if (!release) return existing;
    seeded.delete(existing.id);
    const album = { ...release, ...existing };
    for (const key of ['tracks', 'credits', 'description', 'apple', 'spotify', 'youtube', 'year']) {
      if (!existing[key]) album[key] = release[key];
    }
    if (existing.tracks) album.selectedTracks = Boolean(existing.selectedTracks);
    if (existing.title === 'Def Squad & Collaborations' || existing.title === 'Rap-Murr-Phobia') album.title = release.title;
    return album;
  }).concat([...seeded.values()]);
  const videoURLs = new Set(legacy.videos.map(video => video.url));
  legacy.videos = [...keithVideos.filter(video => !videoURLs.has(video.url)), ...legacy.videos];
  if (JSON.stringify(legacy.sections) === JSON.stringify(starter.sections.filter(section => section !== 'Official Videos'))) {
    legacy.sections = [...starter.sections];
  }
  legacy.catalogVersion = 1;
  write('tenants', tenants);
}
if (legacy && legacy.catalogVersion < 2) {
  for (const album of legacy.albums) {
    const release = keithCatalog.find(record => record.id === album.id);
    if (release?.spotify && !album.spotify) album.spotify = release.spotify;
  }
  legacy.catalogVersion = 2;
  write('tenants', tenants);
}
if (legacy && legacy.catalogVersion < 3) {
  const slide = legacy.albums.find(album => album.id === 'slide');
  if (slide && !slide.artwork) slide.artwork = keithCatalog.find(album => album.id === 'slide')?.artwork;
  legacy.catalogVersion = 3;
  write('tenants', tenants);
}
let tenantId = read('selected', 'keith');
if (!tenants[tenantId]) tenantId = 'keith';
let tenant = tenants[tenantId];
const fanDefaults = { email: '', saved: [], favorites: [], history: [], videos: [], carts: [], orders: [], playlists: [], imports: [], streamLinks: [], externalPurchases: [], events: {} };
let fan = { ...fanDefaults, ...read('fan:' + tenantId, {}) };
const saveFan = () => write('fan:' + tenantId, fan);
const saveTenant = () => write('tenants', tenants);
const trackId = (value) => /^[0-2]$/.test(value) ? Number(value) : value;
const nativeTracks = (album) => album.recordings || [];
const demoPurchased = () => fan.orders.some(order => order.lines.some(line => line.kind === 'digital' && line.id === 'loops'));
const purchasedTracks = () => demoPurchased() ? tracks.map(track => ({ ...track, id:'purchase:' + track.id, artist:'Crate Sessions · Store demo purchase' })) : [];
function getTrack(id) {
  if (String(id).startsWith('provider:')) {
    const [, provider, releaseId] = id.split(':');
    const album = tenant.albums.find(release => release.id === releaseId);
    const choice = album && providerChoices(album).find(item => item.key === provider);
    if (choice) return { ...choice, id, title:album.title, artist:choice.label };
  }
  const savedStream = fan.streamLinks.find(item => item.id === id);
  if (savedStream) return savedStream;
  if (String(id).startsWith('purchase:')) return purchasedTracks().find(track => track.id === id);
  const imported = fan.imports.find(item => item.id === id);
  if (imported) return { ...imported, localFile:true, artist:'My audio files' };
  if (id === primaryDemo.id && tenantId === 'keith') return primaryDemo;
  if (typeof id === 'number') return tracks[id];
  for (const album of tenant.albums) {
    const recording = nativeTracks(album).find(item => item.id === id);
    if (recording) return { ...recording, album, localFile:true };
  }
}
let mediaDatabase;
function mediaStore(mode, operation) {
  mediaDatabase ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('mission101-recordings', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('audio');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { mediaDatabase = undefined; throw error; });
  return mediaDatabase.then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction('audio', mode);
    const request = operation(transaction.objectStore('audio'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  }));
}
const mediaKey = (id) => tenantId + '/' + id;
function savedTrackButtons(ids) {
  return ids.map(getTrack).filter(Boolean).map(t => button(playbackIcon('play') + h(t.title), 'play', t.id, 'outline')).join(' ');
}
const event = (key) => { fan.events[key] = (fan.events[key] || 0) + 1; saveFan(); };
const playbackIcon = (name) => '<span class="playback-icon playback-' + name + '" aria-hidden="true"></span>';
const button = (label, action, value = '', css = '') => '<button type="button" class="' + css + '" data-do="' + action + '" data-val="' + h(value) + '">' + label + '</button>';
const link = (label, route, css = '') => '<a class="' + css + '" href="#' + route + '">' + label + '</a>';
const icon = (glyph, title, action, val = '') => '<button type="button" class="icon" title="' + title + '" aria-label="' + title + '" data-do="' + action + '" data-val="' + h(val) + '">' + glyph + '</button>';
const currency = (amount) => new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(amount / 100);
const route = () => location.hash.slice(1).split('/');
const heading = (kicker, title, body = '') => '<div class="heading"><div class="eyebrow">' + kicker + '</div><h1>' + title + '</h1>' + (body ? '<p>' + body + '</p>' : '') + '</div>';
const empty = (message) => '<div class="empty">' + message + '</div>';
const coverImage = (url) => safeURL(url) ? '<img src="' + h(url) + '" alt="" loading="lazy" decoding="async">' : '';
const cover = (item) => '<div aria-hidden="true" class="cover tone-' + (item.style % 6) + '"><span class="cover-brand">' + h(item.artist || tenant.name) + '</span><strong>' + h(item.title) + '</strong><span class="cover-year">' + h(item.year || 'DEMO ARTWORK') + '</span>' + coverImage(item.artwork) + '</div>';
function card(album) {
  const track = nativeTracks(album)[0];
  const provider = providerChoices(album)[0];
  const playable = track?.id || (provider && providerId(provider.key, album.id));
  return '<article class="record"><a class="record-detail" href="#album/' + h(album.id) + '">' + cover(album) +
    '<strong>' + h(album.title) + '</strong><small>' + h(album.year || album.category) + '</small></a>' +
    (playable ? '<button type="button" class="record-play" data-do="play" data-val="' + h(playable) +
      '" aria-label="Play ' + h(album.title) + ' in the store" title="Play in the store">' + playbackIcon('play') + '</button>' : '') + '</article>';
}
const safeURL = (value) => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; }
};
let catalogMode = 'crate';
let category = 'All records';
function crate(all = false) {
  const albums = all && category !== 'All records' ? tenant.albums.filter(a => a.category === category) : tenant.albums;
  const paged = !all || catalogMode === 'crate';
  const pages = Array.from({ length:Math.ceil(albums.length / 4) }, (_, index) =>
    '<div class="crate-page" role="group" aria-label="Releases ' + (index * 4 + 1) + ' to ' + Math.min(albums.length, index * 4 + 4) + '">' +
    albums.slice(index * 4, index * 4 + 4).map(card).join('') + '</div>');
  const controls = (all ? '<label class="filter">Category <select id="category">' + ['All records', ...new Set(tenant.albums.map(a => a.category))].map(item => '<option ' + (item === category ? 'selected' : '') + '>' + h(item) + '</option>').join('') + '</select></label>' + button(catalogMode === 'crate' ? 'Grid view' : 'Crate view', 'layout', '', 'outline') : '') +
    ((paged && pages.length > 1) ? icon('←', 'Previous records', 'slide', '-1') + icon('→', 'Next records', 'slide', '1') : '');
  return '<section class="section crates-section"><div class="section-head"><div><div class="eyebrow">DIG THE DISCOGRAPHY</div><h2>From the Crates</h2></div><div class="actions">' + (!all ? link('View discography ↗', 'music', 'text-link') : '') + controls + '</div></div>' +
    (albums.length ? '<div id="crate" class="' + (paged ? 'crate' : 'grid') + '" tabindex="0" aria-label="Records">' + (paged ? pages.join('') : albums.map(card).join('')) + '</div>' : empty('No records in this category.')) + '</section>';
}
function signup() {
  return '<form data-form="fan" class="inline"><label>Email <input type="email" name="email" required value="' + h(fan.email) + '" placeholder="you@example.com"></label><button class="gold">Save email</button></form>';
}
const sections = {
  'From the Crates': () => crate(),
  'Official Videos': () => videoSection(3),
  'Behind the Records': () => '<article class="feature"><div class="eyebrow">STORIES FROM THE CATALOG</div><h2>Behind the Records</h2><p>Explore the albums and the Def Squad era.</p>' + link('Explore the discography ↗', 'music', 'text-link') + '</article>',
  'The Vault': () => '<article class="feature"><div class="eyebrow">THE ARCHIVE</div><h2>The Vault</h2><p>Discover the archive and hear the local playback demo.</p>' + link('Open the Vault ↗', 'vault', 'text-link') + '</article>',
  'Merch Store': () => '<article class="feature"><h2>Merch Store</h2><p>Browse sample apparel and collectibles.</p>' + link('Browse merch ↗', 'merch', 'text-link') + '</article>',
  'Fan Community': () => '<article class="feature"><h2>Fan Community</h2><p>Save an email for this local fan profile.</p>' + signup() + '</article>',
};
function home() {
  const name = h(tenant.name).split(/\s+/);
  const fullWidth = new Set(['From the Crates', 'Official Videos']);
  let content = '';
  let features = [];
  for (const section of tenant.sections) {
    if (fullWidth.has(section)) {
      if (features.length) content += '<div class="features home-features">' + features.join('') + '</div>';
      features = [];
      content += sections[section]();
    } else if (Object.hasOwn(sections, section)) {
      features.push(sections[section]());
    }
  }
  if (features.length) content += '<div class="features home-features">' + features.join('') + '</div>';
  const portrait = tenantId === 'keith' ? '<figure class="hero-collage"><div class="artist-print"><img src="/keith-murray-1994.jpeg" alt="Keith Murray in a green jacket on an XXL Freshmen ’94 magazine-style page" width="480" height="640" fetchpriority="high"></div></figure>' : '';
  return '<section class="hero' + (portrait ? ' hero-artist' : '') + '">' + portrait + '<div class="hero-content"><div class="eyebrow"><span class="line"></span> THE DIGITAL RECORD STORE</div><h1>' + (name.length > 1 ? name.slice(0, -1).join(' ') + '<br>' : '') + '<em>' + name.at(-1) + '</em></h1><p>' + h(tenant.tagline) + '</p><div class="actions">' +
    link('Explore the music <span>↗</span>', 'music', 'gold') + button(playbackIcon('play') + 'Play demo', 'play', demoTracks()[0].id, 'outline') + (tenant.videos.length ? link('Watch videos', 'videos', 'outline') : '') +
    '<small class="hero-powered">Powered by <strong>Mission 101 Media</strong></small></div></div><small class="hero-caption">PRIVATE ARTIST PREVIEW</small></section>' + content;
}
function albumBackdrop(album, lazy = false) {
  const source = tenantId === 'keith' && keithCatalog.find(release =>
    release.id === album?.id && release.artwork === album.artwork);
  if (!source) return '';
  return '<div class="album-backdrop" aria-hidden="true"><img src="/album-backdrops/' + h(source.id) +
    '.jpg" alt="" decoding="async"' + (lazy ? ' loading="lazy"' : '') + '></div>';
}
function albumPage(id) {
  const album = tenant.albums.find(item => item.id === id);
  if (!album) return empty('This record is unavailable.');
  const providers = providerChoices(album);
  const tracks = nativeTracks(album);
  const backdrop = albumBackdrop(album, true);
  return '<section class="section"><div class="album-detail">' + albumBackdrop(album) + cover(album) + '<div>' + heading(h(album.artist || album.category) + (album.year ? ' / ' + h(album.year) : ''), h(album.title), h(album.description)) +
    '<div class="actions">' + (tracks.length ? button(playbackIcon('play') + 'Play release', 'play', tracks[0].id, 'gold') : '') +
    providers.map((provider, index) => button(playbackIcon('play') + 'Play · ' + provider.label, 'play', providerId(provider.key, id), index === 0 && !tracks.length ? 'gold' : 'outline')).join('') +
    (providers.length ? button('Add to playlist', 'release-playlist', id, 'outline') : '') +
    button(fan.saved.includes(id) ? '♥ Saved' : '♡ Save release', 'save', id, 'outline') + '</div></div></div>' +
    '<div class="feature release-panel release-sources">' + backdrop + '<h2>Purchases</h2><div class="actions">' +
    (safeURL(album.qobuz) ? externalLink('Buy on Qobuz ↗', album.qobuz) : '') +
    button('Record an external purchase', 'record-purchase', id, 'outline') + '</div></div>' +
    (tracks.length ? '<div class="feature release-panel">' + backdrop + '<h2>Listen in the store</h2>' + tracks.map(t => trackRow(t, 'Available in this local preview')).join('') + '</div>' : '') +
    '<div class="feature release-panel release-tracklist">' + backdrop + '<h2>' + (album.selectedTracks ? 'Selected tracks &amp; credits' : 'Tracklist &amp; credits') + '</h2>' +
    (album.tracks ? '<ol>' + album.tracks.split('\n').filter(Boolean).map(track => '<li>' + h(track) + '</li>').join('') + '</ol>' : '<p>Track listings can be added in Artist Studio.</p>') + (album.credits ? '<p>' + h(album.credits) + '</p>' : '') + '</div>' +
    relatedVideos(album) + '</section>';
}
function products(kind) {
  return tenant.products.filter(p => p.kind === kind).map(p => '<article class="product">' + cover(p) + '<h3>' + h(p.title) + '</h3><p>' + currency(p.price) + ' · Demo product</p>' +
    (p.stock ? '<form data-form="cart"><input type="hidden" name="id" value="' + h(p.id) + '">' +
    (p.sizes ? '<label>Size <select name="size">' + p.sizes.split(',').map(size => '<option>' + h(size.trim()) + '</option>').join('') + '</select></label>' : '') +
    '<button class="gold">Add to bag</button></form>' : '<p>Out of stock</p>') + '</article>').join('');
}
function store(kind) {
  const catalog = kind === 'digital' && tenant.albums.length ?
    '<div class="section-head"><div><div class="eyebrow">MUSIC TO EXPLORE</div><h2>Catalog releases</h2></div></div><div class="grid">' + tenant.albums.map(card).join('') + '</div>' : '';
  return '<section class="section">' + heading('STOREFRONT PREVIEW', kind === 'merch' ? 'Merch Store' : 'Music Store',
    kind === 'digital' ? 'Listen to the catalog through official music services and try the direct-to-fan checkout with a sample release.' : 'Product concepts for the artist storefront.') +
    catalog + '<div class="section-head demo-heading"><div class="eyebrow">DEMO CHECKOUT</div></div><div class="grid">' +
    (products(kind) || empty('No products available.')) + '</div></section>';
}
function trackRow(t, note) {
  return '<div class="row"><span><strong>' + h(t.title) + '</strong><small>' + note + '</small></span><div class="actions">' + button(playbackIcon('play') + 'Play', 'play', t.id, 'outline') +
    button('Add to playlist', 'pick-playlist', t.id, 'outline') + icon(fan.favorites.includes(t.id) ? '♥' : '♡', 'Toggle favorite for ' + h(t.title), 'favorite', t.id) + '</div></div>';
}
function demoList() {
  return demoTracks().map(t => trackRow(t, t.embed ? h(t.artist) + ' · Official music video' : t.artist ? h(t.artist) + ' · Local demo track' : 'Original demo instrumental')).join('');
}
function videoCard(video) {
  const poster = coverImage(video.poster);
  return '<article class="video-card">' + button((poster || '<span class="video-fallback"></span>') + '<span class="video-play">' + playbackIcon('play') + '</span><span class="visually-hidden">Watch ' + h(video.title) + '</span>', 'watch', video.id, 'video-frame') +
    '<div class="video-label"><small>' + h(video.category) + (video.year ? ' · ' + h(video.year) : '') + '</small><h3>' + h(video.title) + '</h3></div></article>';
}
function videoSection(count) {
  const items = tenant.videos.slice(0, count).map(videoCard).join('');
  if (!items && count) return '';
  return '<section class="section"><div class="section-head">' +
    (count ? '<div><div class="eyebrow">ON SCREEN</div><h2>Official Videos</h2></div>' + link('View video library ↗', 'videos', 'text-link') : heading('ON SCREEN', 'Videos', 'Official music videos from the catalog.')) +
    '</div>' + (items ? '<div class="video-grid">' + items + '</div>' : empty('Authorized videos can be added in Artist Studio.')) + '</section>';
}
function videos() {
  return videoSection();
}
function relatedVideos(album) {
  const items = tenant.videos.filter(video => video.album === album.id).map(videoCard).join('');
  return items ? '<div class="related-videos release-panel">' + albumBackdrop(album, true) + '<div class="section-head"><h2>From this release</h2></div><div class="video-grid">' + items + '</div></div>' : '';
}
function applePlayerURL(value) {
  const url = safeURL(value);
  if (!url) return '';
  const parsed = new URL(url);
  if (parsed.hostname !== 'music.apple.com' || !/^\/[a-z]{2}\/(album|song|playlist)\/(?:[^/]+\/)?[\w.-]+$/.test(parsed.pathname)) return '';
  const track = parsed.searchParams.get('i');
  return 'https://embed.music.apple.com' + parsed.pathname + (/^\d+$/.test(track || '') ? '?i=' + track : '');
}
function spotifyPlayerURL(value) {
  const url = safeURL(value);
  if (!url) return '';
  const parsed = new URL(url);
  const resource = parsed.pathname.match(/^\/(?:intl-[a-z-]+\/)?(album|track|playlist)\/([A-Za-z0-9]{22})\/?$/);
  return parsed.hostname === 'open.spotify.com' && resource ? 'https://open.spotify.com/embed/' + resource[1] + '/' + resource[2] : '';
}
const providerId = (key, albumId) => 'provider:' + key + ':' + albumId;
function providerChoices(album) {
  const video = tenant.videos.find(item => item.album === album.id && videoEmbed(item.url));
  return [
    { key:'apple', label:'Apple Music', embed:applePlayerURL(album.apple) },
    { key:'spotify', label:'Spotify', embed:spotifyPlayerURL(album.spotify) },
    ...(video ? [{ key:'video', label:'Official video', embed:videoEmbed(video.url) }] : []),
  ].filter(provider => provider.embed);
}
const externalLink = (label, url) => '<a class="outline" target="_blank" rel="noopener noreferrer" data-external href="' + h(url) + '">' + label + '</a>';
function vault() {
  return '<section class="section">' + heading('THE ARCHIVE', 'The Vault', 'Listen to the tracks available in this local preview.') + '<div class="feature"><h2>Playback sampler</h2>' + demoList() +
    '</div><div class="feature"><h2>Behind the Records</h2><p>Browse the releases and collaborations that define the catalog.</p>' + link('Browse the catalog ↗', 'music', 'text-link') + '</div></section>';
}
function library() {
  const purchases = fan.orders.flatMap(order => order.lines.filter(l => l.kind === 'digital'));
  return '<section class="section">' + heading('YOUR COLLECTION', 'My Library', fan.email ? h(fan.email) : 'Your collection is stored in this browser.') +
    '<div class="features"><article class="feature"><h2>Demo purchases</h2>' + (purchases.length ? purchases.map(p => '<div class="row"><span>' + h(p.title) + '</span>' + (p.id === 'loops' ? '<a class="outline" href="/demo-0.wav" download>Download demo WAV</a>' : '') + '</div>').join('') : '<p>Your demo digital orders will appear here.</p>') +
    (purchasedTracks().length ? '<h3>Play tracks from your demo order</h3>' + purchasedTracks().map(t => trackRow(t, 'From your store demo order')).join('') : '') +
    '</article><article class="feature"><h2>My audio files</h2><form data-form="import-track"><label>Audio file<input type="file" name="audio" accept=".mp3,.wav,.ogg,.aac,.m4a,.flac,.opus" required></label>' +
    '<button class="gold">Import audio</button></form>' + fan.imports.map(t => trackRow(t, 'Stored in this browser')).join('') +
    '</article><article class="feature"><h2>Streaming links</h2><p>Save a song or release link from Apple Music, Spotify, YouTube, or Vimeo.</p>' +
    '<form data-form="stream-link">' + field('Track or release title', 'title', '', 'text', 'required maxlength="120"') +
    field('Streaming link', 'url', '', 'url', 'required') + '<button class="gold">Save streaming link</button></form>' +
    fan.streamLinks.map(t => trackRow(t, h(t.artist))).join('') +
    '</article><article class="feature"><h2>External purchases</h2><p>Record purchases made on another service. You can import the audio file if the service gives you a download.</p>' +
    button('Record purchase', 'record-purchase', '', 'outline') +
    fan.externalPurchases.map(p => '<div class="row"><span>' + h(p.title) + '<small>Recorded by you · ' + h(p.store) + '</small></span>' +
      (p.url ? externalLink('Open purchase ↗', p.url) : '') + '</div>').join('') +
    '</article><article class="feature"><h2>Saved albums</h2>' + (tenant.albums.filter(a => fan.saved.includes(a.id)).map(a => '<p>' + link(h(a.title), 'album/' + h(a.id), 'text-link') + '</p>').join('') || '<p>Save an album from the catalog.</p>') +
    '</article><article class="feature"><h2>Listening history</h2>' + (savedTrackButtons(fan.history) || '<p>Played tracks will appear here.</p>') +
    '<h3>Favorites</h3>' + (savedTrackButtons(fan.favorites) || '<p>Favorite tracks will appear here.</p>') +
    '</article><article class="feature"><h2>Playlists</h2><form data-form="playlist" class="inline"><label>Name <input name="name" required maxlength="60"></label><button class="gold">Create</button></form>' +
    fan.playlists.map((p, index) => '<div class="row"><span>' + h(p.name) + '<small>' + p.tracks.map(getTrack).filter(Boolean).map(t => h(t.title + (t.embed ? ' (' + t.artist + ')' : ''))).join(' · ') + '</small></span>' + button('Play playlist', 'playlist', index, 'outline') + '</div>').join('') +
    '</article><article class="feature"><h2>Demo orders</h2>' + (fan.orders.map(o => '<p>' + h(o.date) + ' · ' + currency(o.total) + ' · Demo checkout</p>').join('') || '<p>Your demo orders will appear here.</p>') +
    '</article><article class="feature"><h2>Watch history</h2>' + (tenant.videos.filter(v => fan.videos.includes(v.id)).map(v => '<p>' + button(h(v.title), 'watch', v.id, 'outline') + '</p>').join('') || '<p>Opened videos will appear here.</p>') + '</article></div></section>';
}
const field = (label, name, value = '', type = 'text', attributes = '') => '<label>' + label + '<input type="' + type + '" name="' + name + '" value="' + h(value) + '" ' + attributes + '></label>';
function studio() {
  const metrics = [['Local plays', fan.events.plays || 0], ['External clicks', fan.events.external || 0], ['Demo orders', fan.orders.length], ['Demo revenue', currency(fan.orders.reduce((sum, order) => sum + order.total, 0))]];
  return '<section class="section">' + heading('MISSION 101 MEDIA', 'Artist Studio', 'Local dashboard. Edits are saved in this browser.') +
    '<div class="metrics">' + metrics.map(([label, value]) => '<div><strong>' + value + '</strong><small>' + label + '</small></div>').join('') + '</div><div class="features">' +
    '<article class="feature"><h2>Brand &amp; homepage</h2><form data-form="brand">' + field('Artist name', 'name', tenant.name, 'text', 'required') + field('Tagline', 'tagline', tenant.tagline) +
    field('Accent', 'accent', tenant.accent, 'color') + '<label>Homepage sections in display order<textarea name="sections" rows="5">' + h(tenant.sections.join('\n')) + '</textarea></label><small>Available sections · ' + Object.keys(sections).join(', ') + '</small><button class="gold">Publish locally</button></form></article>' +
    '<article class="feature"><h2>Catalog</h2>' + tenant.albums.map(a => '<div class="row"><span>' + h(a.title) + '</span>' + '<div class="actions">' + button('Edit', 'edit-album', a.id, 'outline') + button('Manage audio', 'audio', a.id, 'outline') + '</div>' + '</div>').join('') +
    button('Add record', 'edit-album', '', 'gold') + '</article><article class="feature"><h2>Products &amp; inventory</h2>' + tenant.products.map(p => '<div class="row"><span>' + h(p.title) + '<small>' + p.stock + ' in stock · ' + currency(p.price) + '</small></span>' + button('Edit', 'edit-product', p.id, 'outline') + '</div>').join('') +
    button('Add product', 'edit-product', '', 'gold') + '</article><article class="feature"><h2>Videos</h2>' + tenant.videos.map(v => '<div class="row"><span>' + h(v.title) + '</span>' + button('Edit', 'edit-video', v.id, 'outline') + '</div>').join('') + button('Add authorized video', 'edit-video', '', 'gold') +
    '</article></div></section>';
}
function platform() {
  return '<section class="section">' + heading('MISSION 101 MEDIA', 'Platform Dashboard', 'Switch storefronts, manage tenant settings, or start a new local storefront.') +
    '<div class="features"><article class="feature"><h2>Artist storefronts</h2>' + Object.entries(tenants).map(([id, t]) => '<div class="row"><span>' + h(t.name) + '</span>' + (id === tenantId ? '<small>Active</small>' : button('Switch', 'tenant', id, 'outline')) + '</div>').join('') +
    '<form data-form="tenant">' + field('Artist name', 'name', '', 'text', 'required') + '<button class="gold">Create storefront</button></form></article>' +
    '<article class="feature"><h2>' + h(tenant.name) + '</h2><form data-form="platform">' + field('Platform fee (%)', 'fee', tenant.fee, 'number', 'required min="0" max="100" step="0.01"') +
    '<label class="check"><input type="checkbox" name="membership" ' + (tenant.membership ? 'checked' : '') + '> Enable membership preview</label><button class="gold">Save settings</button></form></article></div></section>';
}
function editForm(kind, id) {
  const collection = { album: 'albums', product: 'products', video: 'videos' }[kind];
  const item = tenant[collection].find(entry => entry.id === id) || {};
  let fields = field('Title', 'title', item.title, 'text', 'required maxlength="120"');
  if (kind === 'album') fields += field('Year', 'year', item.year, 'number', 'min="1900" max="2100"') + field('Category', 'category', item.category || 'Classic albums', 'text', 'required') +
    '<label>Tracklist, one title per line<textarea name="tracks">' + h(item.tracks) + '</textarea></label>' + field('Credits','credits',item.credits) + field('Description','description',item.description) +
    field('Spotify URL','spotify',item.spotify,'url') + field('Apple Music URL','apple',item.apple,'url') + field('YouTube Music URL','youtube',item.youtube,'url');
  if (kind === 'product') fields += '<label>Type<select name="kind"><option value="digital">Digital music</option><option value="merch" ' + (item.kind === 'merch' ? 'selected' : '') + '>Merchandise</option></select></label>' +
    field('Price (USD)', 'price', item.price == null ? '' : item.price / 100, 'number', 'required min="0" step=".01"') + field('Inventory', 'stock', item.stock ?? 1, 'number', 'required min="0" step="1"') + field('Variations, comma-separated', 'sizes', item.sizes);
  if (kind === 'video') fields += field('Category', 'category', item.category || 'Music videos', 'text', 'required') + field('YouTube or Vimeo URL', 'url', item.url, 'url', 'required');
  openPanel((id ? 'Edit ' : 'Add ') + kind, '<form data-form="edit-' + kind + '"><input type="hidden" name="id" value="' + h(id) + '">' + fields + '<button class="gold">Save ' + kind + '</button></form>');
}
function recordingPanel(album) {
  const rows = nativeTracks(album).map(t => '<div class="row"><span>' + h(t.title) + '<small>' + h(t.filename) + '</small></span>' +
    button('Unpublish', 'unpublish-audio', t.id, 'outline') + '</div>').join('');
  openPanel('Audio · ' + album.title, rows +
    '<p>Attach an MP3, WAV, Ogg, AAC, or M4A recording to this album. Files are stored in this browser.</p>' +
    '<form data-form="recording"><input type="hidden" name="album" value="' + h(album.id) + '">' +
    field('Track title', 'title', '', 'text', 'required maxlength="120"') +
    '<label>Audio file<input type="file" name="audio" accept=".mp3,.wav,.ogg,.aac,.m4a" required></label>' +
    '<label class="check"><input type="checkbox" name="rights" required> I have permission to make this recording available for streaming.</label>' +
    '<button class="gold">Publish audio locally</button></form>');
}
function videoEmbed(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    const host = url.hostname;
    const id = host === 'youtu.be' ? url.pathname.split('/')[1] :
      ['youtube.com','www.youtube.com','m.youtube.com'].includes(host) ? (url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1]) : '';
    if (/^[\w-]{11}$/.test(id || '')) return 'https://www.youtube-nocookie.com/embed/' + id + '?cc_load_policy=1';
    if (['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host)) {
      const match = url.pathname.match(/^\/(?:video\/)?(\d+)\/?$/);
      if (match) return 'https://player.vimeo.com/video/' + match[1];
    }
  } catch { /* Invalid URLs cannot be embedded. */ }
  return '';
}
const panel = $('#panel');
const closePanel = () => { if (panel.open) panel.close(); };
panel.addEventListener('close', () => { if (!panel.open) panel.replaceChildren(); });
function openPanel(title, html) {
  panel.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + h(title) + '</h2>' + icon('×', 'Close dialog', 'close') + '</div>' + html;
  panel.setAttribute('aria-labelledby','dialog-title');
  if (!panel.open) panel.showModal();
}
let notification;
function toast(message) {
  $('#toast').textContent = message;
  clearTimeout(notification);
  notification = setTimeout(() => { $('#toast').textContent = ''; }, 3000);
}
function cartLines() {
  return fan.carts.flatMap((line, index) => {
    const p = tenant.products.find(product => product.id === line.id);
    return p ? [{ ...line, title: p.title, kind: p.kind, price: p.price, index }] : [];
  });
}
function cart() {
  const lines = cartLines();
  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  openPanel('Shopping bag', lines.length ? lines.map(l => '<div class="row"><span>' + h(l.title) + '<small>' + h(l.size) + ' · Qty ' + l.qty + ' · ' + currency(l.price * l.qty) + '</small></span>' + button('Remove', 'remove', l.index, 'outline') + '</div>').join('') +
    '<p><strong>Subtotal ' + currency(total) + '</strong></p><p>Local checkout. No payment or fulfillment is processed.</p>' + button('Review demo order', 'review', '', 'gold') : empty('Your bag is empty.'));
}
function renderHeader(page) {
  document.documentElement.style.setProperty('--gold', tenant.accent);
  document.documentElement.toggleAttribute('data-golden-era', tenantId === 'keith');
  document.title = tenant.name + ' · Digital Record Store';
  $('#header').innerHTML = '<div class="header-inner">' + link('<span class="mark" aria-hidden="true">◉</span><span>' + h(tenant.name) + '<small>RECORD STORE</small></span>', '', 'brand') +
    '<nav aria-label="Storefront">' + nav.map(([path, title]) => '<a href="#' + path + '" ' + (page === path ? 'aria-current="page"' : '') + '>' + title + '</a>').join('') + '</nav><div class="utility">' + icon('⌕', 'Search', 'search') +
    icon('♧', 'Notifications', 'notifications') + icon('♙', 'Fan profile', 'account') + icon('▣' + (fan.carts.length ? '<sup>' + fan.carts.reduce((n, l) => n + l.qty, 0) + '</sup>' : ''), 'Shopping bag', 'cart') + '</div></div>';
}
function render() {
  const [page, id] = route();
  const pages = { '': home, music: () => crate(true), album: () => albumPage(id), videos, store: () => store('digital'), merch: () => store('merch'), vault, library, studio, platform };
  const known = Object.hasOwn(pages, page);
  $('#content').innerHTML = known ? pages[page]() : '<section class="section">' + empty('Page unavailable. ' + link('Return home', '', 'text-link')) + '</section>';
  renderHeader(page);
  $('#footer').innerHTML = '<span class="footer-powered">Powered by <strong>Mission 101 Media</strong> <small>Private artist preview</small></span><div class="actions">' + link('Artist Studio', 'studio') + link('Platform Dashboard', 'platform') + '</div>';
}
const audio = $('#audio');
let current = demoTracks()[0].id;
let loaded = false;
let playbackRequest = 0;
let localAudioURL;
let providerActive = false;
const providerDock = document.createElement('aside');
providerDock.id = 'provider-player';
providerDock.hidden = true;
providerDock.setAttribute('aria-label', 'Streaming service player');
document.body.append(providerDock);
function closeProvider() {
  providerActive = false;
  providerDock.hidden = true;
  providerDock.replaceChildren();
}
function openProvider(track) {
  audio.pause();
  providerActive = true;
  providerDock.hidden = false;
  providerDock.innerHTML = '<div class="dialog-head"><strong>' + h(track.title) + ' · ' + h(track.artist) + '</strong>' +
    icon('×', 'Close streaming service player', 'close-provider') + '</div>' +
    '<iframe title="' + h(track.artist + ' player for ' + track.title) + '" src="' + h(track.embed) +
    '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>' +
    '<p>Use the embedded controls to play. Full tracks depend on the provider and your account.</p><div class="actions">' +
    (queue.length > 1 ? button('Next in queue', 'next', '', 'outline') : '') +
    button('Add to playlist', 'pick-playlist', track.id, 'outline') + '</div>';
}
let shuffle = false;
let queue = demoTracks().map(t => t.id);
const formatTime = (time) => Number.isFinite(time) ? Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0') : '0:00';
function updateProgress() {
  if (providerActive) {
    $('#progress').disabled = true;
    $('#elapsed').textContent = '';
    $('#duration').textContent = '';
    return;
  }
  $('#progress').disabled = false;
  $('#progress').max = audio.duration || 0;
  $('#progress').value = audio.currentTime;
  $('#elapsed').textContent = formatTime(audio.currentTime);
  $('#duration').textContent = formatTime(audio.duration);
}
function renderPlayer() {
  const track = getTrack(current) || tracks[0];
  $('#player').innerHTML = '<div class="now"><span class="disc ' + (!audio.paused ? 'spinning' : '') + '"></span><div><strong>' + h(track.title) + '</strong><small>' + (track.album ? h(track.album.title) : h(track.artist || 'Crate Sessions') + (track.embed || track.localFile || String(current).startsWith('purchase:') ? '' : ' · Demo audio')) + '</small></div></div><div class="player-middle"><div class="transport">' +
    icon('⤨', shuffle ? 'Disable shuffle' : 'Enable shuffle', 'shuffle') + icon(playbackIcon('previous'), 'Previous track', 'previous') + '<span class="play-circle">' + icon(playbackIcon(audio.paused ? 'play' : 'pause'), providerActive ? 'Focus streaming player' : audio.paused ? 'Play' : 'Pause', 'toggle') + '</span>' +
    icon(playbackIcon('next'), 'Next track', 'next') + icon('↻', audio.loop ? 'Disable repeat' : 'Enable repeat', 'repeat') +
    '</div><div class="progress"><span id="elapsed"></span><input id="progress" type="range" min="0" max="0" step=".1" aria-label="Seek playback"><span id="duration"></span></div></div><div class="player-right">' +
    icon(fan.favorites.includes(current) ? '♥' : '♡', 'Toggle favorite', 'favorite', current) + icon('☰', 'Playback queue', 'queue') + '<label><span>Volume</span><input id="volume" type="range" min="0" max="1" step=".01" value="' + audio.volume + '" aria-label="Volume"></label></div>';
  $('#player').classList.toggle('shuffle', shuffle);
  $('#player').classList.toggle('repeat', audio.loop);
  updateProgress();
}
async function play(id, preserveQueue = false) {
  const track = getTrack(id);
  if (!track) return;
  const request = ++playbackRequest;
  if (track.embed) {
    closePanel();
    if (!preserveQueue) queue = id === publicDemo.id ? demoTracks().map(track => track.id) : [id];
    current = id;
    loaded = false;
    openProvider(track);
    fan.history = [id, ...fan.history.filter(item => item !== id)];
    event('external');
    renderPlayer();
    return;
  }
  closeProvider();
  if (!loaded || current !== id || audio.ended) {
    let source = track.src;
    if (track.localFile) {
      try {
        const file = await mediaStore('readonly', store => store.get(mediaKey(id)));
        if (request !== playbackRequest) return;
        if (!file) return toast('This recording is unavailable in this browser.');
        source = URL.createObjectURL(file);
      } catch {
        if (request === playbackRequest) toast('The stored recording could not be opened.');
        return;
      }
    }
    if (localAudioURL) URL.revokeObjectURL(localAudioURL);
    localAudioURL = track.localFile ? source : undefined;
    current = id;
    loaded = true;
    audio.src = source;
    fan.history = [id, ...fan.history.filter(i => i !== id)];
    event('plays');
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({ title: track.title,
        artist: track.album ? tenant.name : track.artist || 'Mission 101 Media · Original demo',
        album: track.album?.title || (track.artist ? 'Local artist preview' : 'Crate Sessions') });
    }
  }
  if (!preserveQueue) queue = (track.album ? nativeTracks(track.album) : String(id).startsWith('purchase:') ? purchasedTracks() : track.localFile ? fan.imports : demoTracks()).map(t => t.id);
  audio.play().catch(error => {
    if (request === playbackRequest && error.name !== 'AbortError') toast('This recording could not be played.');
  });
  renderPlayer();
}
function move(direction, automatic = false) {
  const index = queue.indexOf(current);
  if (providerActive && queue.length === 1) return;
  if (shuffle && queue.length > 1) {
    const choices = queue.filter(i => i !== current);
    play(choices[Math.floor(Math.random() * choices.length)], true);
  } else if (!automatic || index < queue.length - 1) {
    play(queue[(index + direction + queue.length) % queue.length], true);
  }
}
function searchResults(term = '') {
  const value = term.trim().toLowerCase();
  const albums = tenant.albums.filter(a => a.title.toLowerCase().includes(value));
  const matches = nav.filter(([, title]) => value && title.toLowerCase().includes(value));
  return '<div class="search-results">' + [...matches.map(([path, title]) => link(title, path, 'row')), ...albums.map(a => link(h(a.title), 'album/' + h(a.id), 'row'))].join('') + (!albums.length && !matches.length ? empty('No results.') : '') + '</div>';
}
function toggleItem(items, value) {
  return items.includes(value) ? items.filter(i => i !== value) : [...items, value];
}
const actions = {
  close: closePanel,
  search: () => { openPanel('Search the store', '<label>Search <input id="search" type="search" placeholder="Albums or sections" autofocus></label>' + searchResults()); $('#search').focus(); },
  notifications: () => openPanel('Notifications', empty('No announcements in this local preview.')),
  account: () => openPanel('Fan profile', '<p>Your email and collection are stored in this browser.</p>' + signup() + '<p>' + link('Open my library ↗', 'library', 'text-link') + '</p>'),
  cart,
  remove: i => { fan.carts.splice(Number(i), 1); saveFan(); renderHeader(route()[0]); cart(); },
  review: () => openPanel('Review demo order', '<p>This checkout tests the local order and library flow. No payment, shipping or fulfillment takes place.</p>' + button('Place demo order', 'order', '', 'gold')),
  order: () => {
    const lines = cartLines();
    const counts = Object.groupBy(lines, line => line.id);
    if (!lines.length || Object.entries(counts).some(([id, group]) => group.reduce((n, l) => n + l.qty, 0) > tenant.products.find(p => p.id === id).stock)) {
      toast('Review your bag. Product availability has changed.'); cart(); return;
    }
    for (const line of lines) tenant.products.find(p => p.id === line.id).stock -= line.qty;
    fan.orders.unshift({ lines, total: lines.reduce((sum, l) => sum + l.price * l.qty, 0), date: new Date().toLocaleDateString() });
    fan.carts = [];
    saveTenant(); saveFan(); closePanel(); render(); location.hash = 'library'; toast('Demo order saved to your library.');
  },
  slide: direction => {
    const crate = $('#crate');
    const pages = [...crate.querySelectorAll('.crate-page')];
    const left = crate.getBoundingClientRect().left;
    const page = pages.reduce((closest, candidate, index) =>
      Math.abs(candidate.getBoundingClientRect().left - left) < Math.abs(pages[closest].getBoundingClientRect().left - left) ? index : closest, 0);
    const next = pages[page + Number(direction)];
    if (next) crate.scrollTo({ left:crate.scrollLeft + next.getBoundingClientRect().left - left, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  },
  layout: () => { catalogMode = catalogMode === 'crate' ? 'grid' : 'crate'; render(); $('[data-do="layout"]')?.focus(); },
  save: id => { fan.saved = toggleItem(fan.saved, id); saveFan(); render(); $('[data-do="save"]')?.focus(); },
  play: id => play(trackId(id)),
  favorite: id => { fan.favorites = toggleItem(fan.favorites, trackId(id)); saveFan(); renderPlayer(); if (['library', 'vault', 'album'].includes(route()[0])) render(); toast(fan.favorites.includes(trackId(id)) ? 'Added to favorites.' : 'Removed from favorites.'); },
  toggle: () => { if (providerActive) { providerDock.querySelector('iframe')?.focus(); return; } if (audio.paused) play(current, true); else audio.pause(); },
  previous: () => move(-1), next: () => move(1),
  shuffle: () => { shuffle = !shuffle; renderPlayer(); },
  repeat: () => { audio.loop = !audio.loop; renderPlayer(); },
  queue: () => openPanel('Playback queue', queue.map(id => '<div class="row"><span>' + h(getTrack(id)?.title) + (id === current && loaded ? '<small>Current track</small>' : '') + '</span>' + button('Play', 'queue-play', id, 'outline') + '</div>').join('') +
    (fan.playlists.length ? '<form data-form="add-track"><label>Add current track to playlist<select name="playlist">' + fan.playlists.map((p, index) => '<option value="' + index + '">' + h(p.name) + '</option>').join('') + '</select></label><button class="gold">Add track</button></form>' : '<p>Create a playlist in My Library to add tracks.</p>')),
  'queue-play': id => play(trackId(id), true),
  playlist: value => { const list = fan.playlists[Number(value)]; const available = list?.tracks.filter(getTrack) || []; if (!available.length) { toast('Add tracks from the playback queue first.'); return; } queue = available; play(queue[0], true); },
  'close-provider': () => { closeProvider(); renderPlayer(); },
  'release-playlist': id => {
    const album = tenant.albums.find(item => item.id === id);
    if (!album) return;
    openPanel('Choose a listening source', '<div class="actions">' + providerChoices(album).map(provider =>
      button(h(provider.label), 'pick-playlist', providerId(provider.key, id), 'outline')).join('') + '</div>');
  },
  'pick-playlist': value => {
    const track = getTrack(trackId(value));
    if (!track) return;
    openPanel('Add to playlist', '<p>' + h(track.title) + '</p><form data-form="add-playlist-item">' +
      '<input type="hidden" name="item" value="' + h(value) + '">' +
      (fan.playlists.length ? '<label>Playlist<select name="existing"><option value="">Create a new playlist</option>' +
        fan.playlists.map((list, i) => '<option value="' + i + '">' + h(list.name) + '</option>').join('') + '</select></label>' : '') +
      field('New playlist name', 'name', '', 'text', 'maxlength="60"') + '<button class="gold">Add</button></form>');
  },
  'record-purchase': id => {
    const album = tenant.albums.find(item => item.id === id);
    openPanel('Record an external purchase', '<p>Save a record of a purchase you already made. Import a downloaded audio file to play it here.</p><form data-form="external-purchase">' +
      field('Release title', 'title', album?.title, 'text', 'required maxlength="120"') + field('Store', 'store', '', 'text', 'required maxlength="60"') +
      field('Link to the release (optional)', 'url', '', 'url') + '<button class="gold">Save purchase record</button></form>');
  },
  watch: id => {
    const video = tenant.videos.find(v => v.id === id);
    const url = video && videoEmbed(video.url);
    if (!url) return toast('This video is unavailable.');
    if (!fan.videos.includes(id)) { fan.videos.unshift(id); saveFan(); }
    playbackRequest++;
    closeProvider();
    audio.pause();
    openPanel(video.title, '<iframe title="' + h(video.title) + '" src="' + h(url) + '" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="actions">' + (video.album ? link('View release', 'album/' + h(video.album), 'outline') : '') +
      '<a class="outline" href="' + h(safeURL(video.url)) + '" target="_blank" rel="noopener noreferrer">Watch on ' +
      (url.includes('vimeo.com') ? 'Vimeo' : 'YouTube') + ' ↗</a></div>' + (video.credits ? '<p><small>' + h(video.credits) + '</small></p>' : ''));
  },
  audio: id => {
    const album = tenant.albums.find(item => item.id === id);
    if (album) recordingPanel(album);
  },
  'unpublish-audio': id => {
    const track = getTrack(id);
    if (!track?.album) return;
    openPanel('Unpublish recording', '<p>Remove ' + h(track.title) + ' from this local catalog and its playlists.</p>' +
      button('Unpublish recording', 'confirm-unpublish-audio', id, 'outline') +
      button('Back to audio', 'audio', track.album.id, 'outline'));
  },
  'confirm-unpublish-audio': async id => {
    const track = getTrack(id);
    if (!track?.album) return;
    try {
      await mediaStore('readwrite', store => store.delete(mediaKey(id)));
    } catch {
      return toast('The recording could not be unpublished.');
    }
    track.album.recordings = nativeTracks(track.album).filter(item => item.id !== id);
    fan.favorites = fan.favorites.filter(item => item !== id);
    fan.history = fan.history.filter(item => item !== id);
    for (const list of fan.playlists) list.tracks = list.tracks.filter(item => item !== id);
    queue = queue.filter(item => item !== id);
    if (!queue.length) queue = demoTracks().map(item => item.id);
    if (current === id) {
      playbackRequest++;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (localAudioURL) URL.revokeObjectURL(localAudioURL);
      localAudioURL = undefined;
      current = queue[0];
      loaded = false;
    }
    saveTenant(); saveFan(); renderPlayer(); recordingPanel(track.album);
    toast('Recording unpublished.');
  },
  'edit-album': id => editForm('album', id),
  'edit-product': id => editForm('product', id),
  'edit-video': id => editForm('video', id),
  tenant: id => { if (Object.hasOwn(tenants, id)) { write('selected', id); location.reload(); } },
};
document.addEventListener('error', e => {
  if (e.target instanceof HTMLImageElement) e.target.hidden = true;
}, true);
document.addEventListener('click', e => {
  if (e.target.closest('.skip')) { e.preventDefault(); $('#content').focus(); return; }
  if (e.target.closest('[data-external]')) event('external');
  if (e.target.closest('dialog a[href^="#"]')) closePanel();
  const control = e.target.closest('[data-do]');
  if (control && Object.hasOwn(actions, control.dataset.do)) actions[control.dataset.do](control.dataset.val);
});
const forms = {
  recording: async (data, form) => {
    const album = tenant.albums.find(item => item.id === data.album);
    const title = data.title.trim();
    const file = data.audio;
    if (!album || !title || data.rights !== 'on') return toast('Enter a title and confirm streaming permission.');
    const formats = { mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', aac:'audio/aac', m4a:'audio/mp4' };
    const type = formats[file.name.split('.').at(-1)?.toLowerCase()];
    if (!file.size || !type || !audio.canPlayType(type)) return toast('Choose an audio format supported by this browser.');
    const recording = { id: newId(), title, filename:file.name, rightsConfirmedAt:new Date().toISOString() };
    const submit = form.querySelector('button[type="submit"], button:not([type])');
    submit.disabled = true;
    try {
      await mediaStore('readwrite', store => store.add(new Blob([file], { type }), mediaKey(recording.id)));
      album.recordings = [...nativeTracks(album), recording];
      try { saveTenant(); } catch (error) {
        album.recordings = album.recordings.filter(item => item.id !== recording.id);
        await mediaStore('readwrite', store => store.delete(mediaKey(recording.id)));
        throw error;
      }
      if (form.isConnected) recordingPanel(album);
      toast('Recording published in this local preview.');
    } catch {
      toast('The browser could not save this recording.');
    } finally {
      submit.disabled = false;
    }
  },
  fan: data => { fan.email = data.email.trim(); saveFan(); closePanel(); render(); toast('Local fan profile saved.'); },
  cart: data => {
    const item = tenant.products.find(p => p.id === data.id);
    if (!item || fan.carts.filter(l => l.id === item.id).reduce((n, l) => n + l.qty, 0) >= item.stock) return toast('Available inventory is already in your bag.');
    const size = data.size || '';
    const existing = fan.carts.find(l => l.id === data.id && l.size === size);
    if (existing) existing.qty++;
    else fan.carts.push({ id: data.id, size, qty: 1 });
    saveFan(); renderHeader(route()[0]); toast('Added to your bag.');
  },
  playlist: data => { if (!data.name.trim()) return; fan.playlists.push({ name: data.name.trim(), tracks: [] }); saveFan(); render(); toast('Playlist created.'); },
  'import-track': async (data, form) => {
    const file = data.audio;
    const formats = {mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',aac:'audio/aac',m4a:'audio/mp4',flac:'audio/flac',opus:'audio/ogg'};
    const type = formats[file.name.split('.').at(-1)?.toLowerCase()];
    if (!file.size || !type || !audio.canPlayType(type)) return toast('Choose an audio format supported by this browser.');
    const submit = form.querySelector('button');
    submit.disabled = true;
    const track = { id:newId(), title:file.name.replace(/\.[^.]+$/, '') || file.name };
    try {
      await mediaStore('readwrite', store => store.add(new Blob([file], { type }), mediaKey(track.id)));
      fan.imports.push(track);
      try { saveFan(); } catch (error) {
        fan.imports = fan.imports.filter(item => item.id !== track.id);
        await mediaStore('readwrite', store => store.delete(mediaKey(track.id)));
        throw error;
      }
      if (form.isConnected) render();
      toast('Audio added to My Library.');
    } catch { toast('The browser could not save this audio file.'); }
    finally { submit.disabled = false; }
  },
  'stream-link': data => {
    const page = safeURL(data.url);
    const title = data.title.trim();
    const url = page ? new URL(page) : null;
    const videoPage = url?.hostname === 'music.youtube.com' && url.pathname === '/watch'
      ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(url.searchParams.get('v') || '') : page;
    const candidates = [
      ['Apple Music', applePlayerURL(page)], ['Spotify', spotifyPlayerURL(page)],
      ['YouTube / Vimeo', videoEmbed(videoPage)],
    ];
    const source = candidates.find(([, embed]) => embed);
    if (!source || !title) return toast('Enter a title and a valid track, album, or video link.');
    const [artist, embed] = source;
    fan.streamLinks.push({ id:newId(), title, artist, embed, page });
    saveFan(); render();
    toast('Streaming link saved to My Library.');
  },
  'external-purchase': data => {
    const title = data.title.trim();
    const store = data.store.trim();
    const url = safeURL(data.url);
    if (!title || !store || (data.url && !url)) return toast('Enter a release title, store, and optional HTTPS link.');
    fan.externalPurchases.push({ title, store, url });
    saveFan(); closePanel();
    if (route()[0] === 'library') render();
    toast('External purchase recorded in My Library.');
  },
  'add-playlist-item': data => {
    const id = trackId(data.item);
    if (!getTrack(id)) return;
    const name = data.name.trim();
    let list = data.existing !== undefined && data.existing !== '' ? fan.playlists[Number(data.existing)] : null;
    if (name) { list = { name, tracks:[] }; fan.playlists.push(list); }
    if (!list) return toast('Choose a playlist or enter a new name.');
    if (!list.tracks.includes(id)) list.tracks.push(id);
    saveFan(); closePanel();
    if (route()[0] === 'library') render();
    toast('Added to ' + list.name + '.');
  },
  'add-track': data => {
    const list = fan.playlists[Number(data.playlist)];
    if (!list) return;
    if (!list.tracks.includes(current)) list.tracks.push(current);
    saveFan(); closePanel(); toast('Track saved to playlist.');
  },
  brand: data => {
    if (!data.name.trim()) return toast('Enter an artist name.');
    Object.assign(tenant, { name:data.name.trim(), tagline:data.tagline, accent:data.accent,
      sections:[...new Set(data.sections.split('\n').map(s => s.trim()).filter(s => Object.hasOwn(sections, s)))] });
    saveTenant(); render(); toast('Homepage published locally.');
  },
  platform: data => { tenant.fee = Number(data.fee); tenant.membership = data.membership === 'on'; saveTenant(); render(); toast('Platform settings saved.'); },
  tenant: data => {
    if (!data.name.trim()) return toast('Enter an artist name.');
    const id = newId();
    tenants[id] = { ...structuredClone(starter), name:data.name.trim(), albums:[], products:[], videos:[] };
    saveTenant(); actions.tenant(id);
  },
};
for (const [kind, collection] of [['album','albums'],['video','videos'],['product','products']]) {
  forms['edit-' + kind] = data => {
    if (!data.title.trim()) return toast('Enter a title.');
    if (kind === 'video' && !videoEmbed(data.url)) return toast('Enter a valid YouTube or Vimeo video URL.');
    if (kind === 'product') {
      data.price = Math.round(Number(data.price) * 100);
      data.stock = Number(data.stock);
    }
    const item = tenant[collection].find(entry => entry.id === data.id);
    if (item) Object.assign(item, data);
    else tenant[collection].push({ ...data, id:newId(), style:tenant[collection].length % 6 });
    saveTenant(); closePanel(); render(); toast('Saved locally.');
  };
}
document.addEventListener('submit', e => {
  const key = e.target.dataset.form;
  if (!key || !Object.hasOwn(forms, key)) return;
  e.preventDefault();
  forms[key](Object.fromEntries(new FormData(e.target)), e.target);
});
document.addEventListener('input', e => {
  if (e.target.id === 'search') $('.search-results').outerHTML = searchResults(e.target.value);
  if (e.target.id === 'progress' && Number.isFinite(audio.duration)) audio.currentTime = Number(e.target.value);
  if (e.target.id === 'volume') audio.volume = Number(e.target.value);
});
document.addEventListener('change', e => {
  if (e.target.id === 'category') { category = e.target.value; render(); $('#category')?.focus(); }
});
window.addEventListener('hashchange', () => { closePanel(); render(); window.scrollTo(0, 0); $('#content').focus({ preventScroll:true }); });
for (const name of ['timeupdate','loadedmetadata','durationchange']) audio.addEventListener(name, updateProgress);
for (const name of ['play','pause']) audio.addEventListener(name, renderPlayer);
audio.addEventListener('ended', () => { move(1, true); renderPlayer(); });
if ('mediaSession' in navigator) {
  for (const [action, handler] of [['play', () => play(current, true)], ['pause', () => audio.pause()], ['previoustrack', actions.previous], ['nexttrack', actions.next]]) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Browser support varies. */ }
  }
}
renderPlayer();
render();
