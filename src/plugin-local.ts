// Entry point for the separate "Fluxer Local" plugin (net.opland.fluxerlocal). It has its own UUID and
// install folder, so updating the main Fluxer plugin never replaces it.
import streamDeck from "@elgato/streamdeck";
import { initClient } from "./app.js";
import { VoiceChannelRpcAction } from "./actions/voice-channel-rpc.js";
import { DeafenRpcAction, MuteRpcAction } from "./actions/voice-settings-rpc.js";
import { desktopVoice } from "./fluxer/desktop-voice.js";

streamDeck.actions.registerAction(new VoiceChannelRpcAction());
streamDeck.actions.registerAction(new MuteRpcAction());
streamDeck.actions.registerAction(new DeafenRpcAction());

await streamDeck.connect();
await initClient();
desktopVoice.start();
