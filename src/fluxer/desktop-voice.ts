import { EventEmitter } from "node:events";
import { client } from "../app.js";
import type { LocalVoice } from "./client.js";

/**
 * Which voice channel the Fluxer desktop app (not a browser tab) is in, and its mute / deafen state, as its
 * local RPC pipe reports it. The gateway can't tell a user's clients apart, so only the desktop app can say.
 */
export interface DesktopVoiceState extends LocalVoice {
	/** A desktop build with local RPC is running and connected. */
	running: boolean;
}

const DISCONNECTED: DesktopVoiceState = { running: false, connected: false, guildId: null, channelId: null, selfMute: false, selfDeaf: false };

class DesktopVoice extends EventEmitter<{ change: [DesktopVoiceState] }> {
	state: DesktopVoiceState = DISCONNECTED;
	private started = false;

	start(): void {
		if (this.started) return;
		this.started = true;
		client.on("localVoice", (s) => {
			this.state = s ? { running: true, ...s } : DISCONNECTED;
			this.emit("change", this.state);
		});
	}

	/** True when the desktop app is connected to this channel. */
	isIn(channelId: string): boolean {
		return this.state.connected && this.state.channelId === channelId;
	}
}

export const desktopVoice = new DesktopVoice();
