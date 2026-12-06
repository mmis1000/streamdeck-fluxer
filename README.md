# Fluxer for Stream Deck

Stream Deck plugin for [Fluxer](https://fluxer.app). Windows, Stream Deck 7.1+.

This repository adds the separate **Fluxer Local** plugin, whose keys control the Fluxer desktop app directly. The
same code is on the [`feat/voice-deep-link`](https://github.com/mmis1000/streamdeck-fluxer/tree/feat/voice-deep-link)
branch of [mmis1000/streamdeck-fluxer](https://github.com/mmis1000/streamdeck-fluxer). Fluxer Local only works with a
Fluxer desktop app built from the
[`feat/voice-deep-link-2026.1124`](https://github.com/mmis1000/fluxer/tree/feat/voice-deep-link-2026.1124) branch of
[mmis1000/fluxer](https://github.com/mmis1000/fluxer): see [Setting up Fluxer Local](#setting-up-fluxer-local).

## Install (development)

```
npm install
npm run build
npm run link      # registers the plugin with Stream Deck (restart the app if asked)
```

`npm run watch` rebuilds on change; `npm run pack` creates a distributable `.streamDeckPlugin`.

## Setup

Drag any Fluxer action onto a key. In the property inspector fill in **Token** (and **Instance** only for
self-hosted Fluxer; empty = fluxer.app). The token is stored in Stream Deck's global settings and is shared by all keys.

## Actions

| Action | What it does |
| --- | --- |
| Mute / Deafen | Presses the shortcut you set in Fluxer. The key shows the real state, read from the gateway. |
| Push to Talk | Holds your push-to-talk shortcut while the key is down. |
| Camera | Presses your Fluxer "Toggle camera" shortcut. The key shows whether your camera is on. |
| Live | Shows whether you are streaming (screen share). Pressing it does nothing, see Limits. |
| Disconnect | Presses your Fluxer "Disconnect from voice" shortcut. The key is red while you are in voice. |
| Status | Online / Idle / Do not disturb / Invisible (`PATCH /v1/users/@me/settings`). |
| Quick Message | Sends a preset message to a channel or DM. |
| Voice Channel | Shows who is in a voice channel; press to open it in the web app. |
| Mentions | Unread mentions + DMs; press to open the web app. |

## Fluxer Local (separate plugin)

`net.opland.fluxerlocal.sdPlugin` is a second, separate plugin for the Fluxer desktop app. It talks to the app over
its local RPC named pipe (`\\.\pipe\fluxer-local-rpc`), so it needs a Fluxer desktop build with local RPC, but no
token or instance URL: the app relays the servers, channels and voice states it already receives.

- **Voice Channel (RPC)** shows who is in a voice channel like **Voice Channel**; pressing it joins or leaves the channel
  in the desktop app (toggle, join only or leave only). When the desktop app is in the key's channel, the speaker icon
  turns green (grey otherwise); the Fluxer API can't tell a desktop connection from a browser one, but the app can.
- **Mute (RPC)** and **Deafen (RPC)** toggle (or only turn on / off) mute and deafen in the desktop app and show its own
  state. No keyboard shortcut is pressed, so a browser tab never reacts.

The keys use two Stream Deck states (off / on) with fixed images, and put their text in the key title, so you can
replace either state's image and change the title font in the Stream Deck app. Voice Channel (RPC) shows the member
count and names in its title; Mute and Deafen leave the title to you, except "Offline" while Fluxer isn't running.

Key presses never bring the app to the front. The first time the plugin connects, Fluxer asks whether to allow it; the
answer is kept in `local-rpc.json` in Fluxer's data folder (delete it to be asked again).

It has its own UUID and install folder, so installing or updating the main Fluxer plugin never replaces it.

### Setting up Fluxer Local

1. **Fluxer desktop with local RPC.** The official Fluxer app has no local RPC. Build the desktop app from the
   [`feat/voice-deep-link-2026.1124`](https://github.com/mmis1000/fluxer/tree/feat/voice-deep-link-2026.1124) branch of
   [mmis1000/fluxer](https://github.com/mmis1000/fluxer) (see `fluxer_desktop/PACKAGING.md` there), then run it and log
   in. Only one Fluxer desktop app can serve the pipe, so close any other Fluxer desktop install.
2. **The plugin.** In this repository:

   ```
   npm install
   npm run build
   npm run link:local     # or: npm run pack:local, then open the .streamDeckPlugin file
   ```

3. **Allow it.** When the plugin first connects, Fluxer asks whether to allow "Fluxer Local (Stream Deck)": choose
   **Allow**.
4. **Add keys** from the **Fluxer Local** category. If a key shows no title, turn on **Show Title** in the key's title
   options (the **T** menu next to the title field).

## Limits

Fluxer has no local RPC like Discord, and voice state is per gateway session, so the plugin cannot mute the running
client through the API. Mute/Deafen/PTT therefore press a keyboard shortcut. Set a matching **global** keybind in
Fluxer (defaults used when the field is empty: mute `ctrl+shift+m`, deafen `ctrl+shift+d`, PTT `ctrl+shift+t`,
camera `ctrl+shift+k`, disconnect `ctrl+shift+e`).

Fluxer only sets mute and deafen by default. Push to talk, camera and disconnect have no shortcut until you set
one in Fluxer (User Settings → Keybinds, with Global on); each key's settings say which one.

Fluxer has no shortcut to start or stop a stream, and starting one needs you to pick a screen or window, so the
plugin cannot start or stop streaming. The Live key shows the state instead. A start/stop key can follow if
Fluxer adds a shortcut for it.
