import streamDeck, { action, type KeyAction, type KeyDownEvent } from "@elgato/streamdeck";
import { FluxerAction } from "../app.js";
import { desktopVoice } from "../fluxer/desktop-voice.js";
import { openProtocolUrl } from "../fluxer/protocol.js";
import { headphonesIcon, micIcon } from "../render.js";

type Settings = {
	/** toggle, on (mute / deafen) or off (unmute / undeafen). Default: toggle. */
	press?: "toggle" | "on" | "off";
};

const log = streamDeck.logger.createScope("voice-settings-rpc");

/**
 * Mute / deafen in the Fluxer desktop app through `fluxer://voice/<setting>?action=...`, with no keyboard
 * shortcut, so a browser tab with the same shortcut never reacts. The key shows the desktop app's own state,
 * read from its voice-state.json; it is neutral while no such desktop build is running.
 */
abstract class VoiceSettingRpc extends FluxerAction<Settings> {
	protected abstract setting: "mute" | "deafen";
	protected abstract icon(on: boolean, known: boolean): string;
	protected abstract active(): boolean;

	constructor() {
		super();
		desktopVoice.on("change", () => this.refresh());
	}

	protected override async draw(a: KeyAction<Settings>): Promise<void> {
		const known = desktopVoice.state.running;
		// `on` = audio flowing, as in the shortcut-based keys.
		await a.setImage(this.icon(known ? !this.active() : true, known));
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const press = ev.payload.settings.press ?? "toggle";
		const url = `fluxer://voice/${this.setting}?action=${press}`;
		log.info(`press: opening ${url}`);
		try {
			await openProtocolUrl(url);
		} catch (error) {
			log.error(`press: could not open ${url}`, error);
			await ev.action.showAlert();
		}
	}
}

@action({ UUID: "net.opland.fluxerlocal.mute" })
export class MuteRpcAction extends VoiceSettingRpc {
	protected setting = "mute" as const;
	protected icon = micIcon;
	protected active = () => desktopVoice.state.selfMute;
}

@action({ UUID: "net.opland.fluxerlocal.deafen" })
export class DeafenRpcAction extends VoiceSettingRpc {
	protected setting = "deafen" as const;
	protected icon = headphonesIcon;
	protected active = () => desktopVoice.state.selfDeaf;
}
