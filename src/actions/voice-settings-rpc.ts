import streamDeck, { action, type KeyAction, type KeyDownEvent } from "@elgato/streamdeck";
import { client, FluxerAction } from "../app.js";
import { desktopVoice } from "../fluxer/desktop-voice.js";

type Settings = {
	/** toggle, on (mute / deafen) or off (unmute / undeafen). Default: toggle. */
	press?: "toggle" | "on" | "off";
};

const log = streamDeck.logger.createScope("voice-settings-rpc");

/**
 * Mute / deafen in the Fluxer desktop app through its local RPC pipe, with no keyboard shortcut, so a browser
 * tab never reacts. The key shows the desktop app's own state; it is neutral while no such build is running.
 */
abstract class VoiceSettingRpc extends FluxerAction<Settings> {
	protected abstract setting: "mute" | "deafen";
	protected abstract active(): boolean;

	constructor() {
		super();
		desktopVoice.on("change", () => this.refresh());
	}

	protected override async draw(a: KeyAction<Settings>): Promise<void> {
		// State 1 = muted / deafened. Without the desktop app the key stays in state 0 and its title says so;
		// otherwise the title is left to the user (undefined restores their own).
		const known = desktopVoice.state.running;
		await a.setState(known && this.active() ? 1 : 0);
		await a.setTitle(known ? undefined : "Offline");
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const press = ev.payload.settings.press ?? "toggle";
		log.info(`press: ${this.setting} ${press}`);
		if (!client.sendLocal({ op: "voice_setting", setting: this.setting, action: press })) {
			log.warn("press: the Fluxer desktop app is not connected");
			await ev.action.showAlert();
		}
	}
}

@action({ UUID: "net.opland.fluxerlocal.mute" })
export class MuteRpcAction extends VoiceSettingRpc {
	protected setting = "mute" as const;
	protected active = () => desktopVoice.state.selfMute;
}

@action({ UUID: "net.opland.fluxerlocal.deafen" })
export class DeafenRpcAction extends VoiceSettingRpc {
	protected setting = "deafen" as const;
	protected active = () => desktopVoice.state.selfDeaf;
}
