# TypeType TV for webOS

A webOS 6+ TV client for [TypeType](https://github.com/TypeType-Video/TypeType), a self-hosted video platform.
Migrated from the native [Android TV client](https://github.com/TypeType-Video/TypeType-TV).

## Features

- Browse the home feed, trending, and recommended videos
- Search videos, channels, and playlists
- Watch videos with HLS playback (up to 4K, HDR on supported screens)
- Video details with description, comments, and related videos
- Library: watch history, liked videos, watch later, playlists
- Subscriptions feed
- Channel and playlist pages
- Device code login and password login
- Designed for TV remote control navigation

## Install on webOS TV

1. Enable developer mode on your LG TV (Settings > General > About TV > press "Developer Mode" app)
2. Download the latest `.ipk` from [releases](../../releases)
3. Install using the webOS CLI:
   ```sh
   ares-install --device <device-name> video.typetype.tv.webos_0.10.0_all.ipk
   ```

## Build

Requirements: Node.js 20+

```sh
npm ci
npm run build
npm run package   # creates .ipk in releases/
```

## Development

```sh
npm install
npm run dev       # Vite dev server on http://localhost:5173
```

## Architecture

- **React 18 + Vite + TypeScript** — web app packaged as webOS `.ipk`
- **Direct API calls** to the TypeType server via browser `fetch`
- **HLS.js** for video playback (HLS streams from TypeType server)
- **Custom TV remote navigation** — arrow keys, OK, Back handled via keyboard events
- **webOS 6+** target (`appinfo.json` with `minOsVersion: "6.0"`)

## License

GNU General Public License v3.0
