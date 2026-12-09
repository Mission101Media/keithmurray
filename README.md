# Keith Murray Digital Record Store

Local Mission 101 Media pilot. Start with Node.js 22 or newer.

```sh
node server.mjs
```

Open [localhost preview](http://127.0.0.1:4173). Set the `PORT` environment variable to use a different port. No dependency installation or external setup is needed for the local build.

- Select **Play demo** to hear the supplied “Get Lifted (Erick Sermon Remix).” Original instrumental loops follow it in the demo queue. The player stays active during navigation.
- Try the music and merch stores to preview the cart, demo order and library flow. The sample EP includes a downloadable demo WAV.
- Use **Artist Studio** in the footer to edit the catalog, attach authorized audio, add authorized YouTube or Vimeo videos, edit merchandise, and set homepage section visibility and order.
- Use **Platform Dashboard** to create and switch local artist storefronts. Settings, fan data and orders are scoped per storefront in browser storage.

Product images are illustrative concepts. The catalog includes release artwork, track lists, credits, and official media links. The catalog Play buttons use embedded players for verified release links. Artist Studio supports catalog and video updates. The demo player uses the supplied recording and original synthetic loops. The local M4A is excluded from Git and can be restored by copying the supplied file to `public/get-lifted-demo.m4a`. In **Artist Studio → Catalog → Manage audio**, enter a track title, select a supported file, and confirm streaming permission. Tracks appear on that album page and can be queued, favorited, and saved to playlists. Audio files are stored in IndexedDB for the current browser and preview origin. Unpublishing removes the saved local copy and its references. Dashboard access, fan profiles, tenant switching, inventory and checkout are local preview flows.

Production requires verified artist assets and rights, a server-side database, authenticated roles and tenant isolation, signed media delivery, real checkout and payment verification, and shipping and fulfillment integrations. Marketing delivery, production analytics, and membership billing/access are not connected. Platform fee and membership settings are saved locally.

## Walkthrough for Keith Murray

Open the [private artist preview](http://127.0.0.1:4173/) and start with **From the Crates**. Open **Enigma** to show its tracklist, Apple Music player, and “The Rhyme” video. Then open **Videos** for the artist-channel collection and **Music Store** for the separation between catalog listening and the sample direct-to-fan checkout.

The release list uses public [Apple Music listings](https://music.apple.com/us/artist/keith-murray/1522886), the [Def Squad listing](https://music.apple.com/us/album/el-nino/1444137472), and [Qobuz's Slide listing](https://www.qobuz.com/us-en/album/slide-keith-murray/c413jhxr1j7la). Catalog covers are loaded from Apple Music's artwork service. Official music videos play through YouTube embeds with a direct YouTube link as a fallback. External artwork and players require internet access. Artist recordings are accessed through those providers. Checkout and artist approval remain separate from the private presentation.

The Keith Murray homepage uses the supplied magazine-style portrait alongside the turntable image. Its color and layout treatment are specific to the Keith Murray storefront.

## Listening and mixed playlists

The record crate opens with four releases. Use its arrows or swipe to see the next four. Use the play button on a cover to open the default embedded player, or open the album details to choose an Apple Music, Spotify, or official video player where available. The player stays open as you browse. Full playback, sign-in, regional availability, and previews are controlled by each provider.

Use **Add to playlist** on a release or track, or save individual supported streaming links in **My Library**. You can mix those entries with imported audio files and the tracks available in a completed local demo order. Local audio advances through the queue automatically. For provider entries, use the provider's play control and the storefront's **Next in queue**. Your library and playlists stay in this browser.

Use **Record an external purchase** to keep a personal purchase record, and **Import audio** if the retailer gives you a playable download. External receipts, subscriptions, and purchases are not synced or verified by the local preview.

## iPhone and iPad app in Xcode

The existing `Keith Murray/Keith Murray.xcodeproj` builds a SwiftUI app for iOS 17 and later. Select the **Keith Murray** scheme and an iPhone or iPad simulator, then press **Run**.

The app loads HTML, CSS, catalog data, backgrounds, and local audio from `Storefront.bundle`. It does not need the local Node web server. To refresh the Xcode bundle after updating the website, run from the workspace root:

```sh
node scripts/sync-ios-storefront.mjs
```

Run the sync command before the first build in a fresh workspace. The script includes the private M4A when present and uses the original demo loops otherwise. Streaming embeds and provider artwork still need internet access. The app has its own browser storage for library entries and Studio edits. Device installs require an Apple signing team, and the store checkout is still a private demo.

## Web hosting on Render

1. Push the web files to a GitHub repository. Include `package.json`, `server.mjs`, `public/`, `scripts/demo-audio.mjs`, and `.gitignore`. The nested Xcode project is optional for web hosting.
2. In the Render Dashboard, create a **Web Service** from the repository. Select **Node** and use `npm install` as the build command and `npm start` as the start command.
3. Set `HOST=0.0.0.0` and `NODE_VERSION=24` in Render’s environment settings. Render supplies `PORT`.
4. Deploy and open the assigned `onrender.com` URL. You can connect a custom domain later through the service settings.

The hosted demo opens the official “Get Lifted” video in the embedded player and includes the original instrumental loops. The supplied M4A is excluded from Git and served only when the local server binds to loopback. Artist Studio and library edits are browser-local and checkout remains a demo. Confirm artwork and artist permissions before sharing the public URL.

## Web hosting on Vercel

Import the web repository in Vercel and keep the root directory at the repository root. `vercel.json` selects **Other**, runs `npm run build`, and serves `dist/`. Commit `vercel.json` and both `scripts/build-web.mjs` and `scripts/demo-audio.mjs` with the web files. The static build uses the official “Get Lifted” video as its featured demo, includes the generated instrumental loops, and excludes the private M4A. No Node server or `HOST` variable is needed on Vercel.
