import { spawn } from "node:child_process";
import streamDeck, { action, type KeyAction, type KeyDownEvent } from "@elgato/streamdeck";
import { client, FluxerAction } from "../app.js";
import { ChannelType } from "../fluxer/client.js";
import { desktopVoice } from "../fluxer/desktop-voice.js";
import { voiceIcon } from "../render.js";

type Settings = {
	channelId?: string;
	/** What a key press does in the desktop app. Default: toggle. */
	press?: "toggle" | "join" | "leave";
};

/**
 * Like Voice Channel, but pressing joins or leaves the channel in the Fluxer desktop app through a
 * `fluxer://voice/<guild>/<channel>?action=...` deep link. Needs a Fluxer desktop build with voice deep links.
 */
@action({ UUID: "net.opland.fluxerlocal.voicerpc" })
export class VoiceChannelRpcAction extends FluxerAction<Settings> {
	protected override datasources = { voiceChannels: [ChannelType.GuildVoice, ChannelType.GroupDM, ChannelType.DM] };

	constructor() {
		super();
		// Redraw when the desktop app joins or leaves a channel (it shows as a frame on the key).
		desktopVoice.on("change", () => this.refresh());
	}

	protected override async draw(a: KeyAction<Settings>, s: Settings): Promise<void> {
		const id = s.channelId;
		const name = (id && client.channelName(id)?.split("›").pop()?.trim()) || "Voice";
		const joinedHere = !!id && desktopVoice.isIn(id);
		await a.setImage(voiceIcon(name, id ? client.membersInChannel(id) : [], client.connected, joinedHere));
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const { channelId: id, press = "toggle" } = ev.payload.settings;
		if (!id) return ev.action.showAlert();
		const guildId = [...client.guilds.values()].find((g) => g.channels.has(id))?.id ?? "@me";
		const url = `fluxer://voice/${guildId}/${id}?action=${press}`;
		log.info(`press: opening ${url}`);
		try {
			await openProtocolUrl(url);
		} catch (error) {
			log.error(`press: could not open ${url}`, error);
			await ev.action.showAlert();
		}
	}
}

const log = streamDeck.logger.createScope("voicerpc");

/**
 * Hands a custom-scheme URL to Windows' registered protocol handler. Stream Deck's openUrl only opens
 * web URLs, so fluxer:// links sent through it never reach the Fluxer app.
 */
function openProtocolUrl(url: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const child = spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
			detached: true,
			stdio: "ignore",
			windowsHide: true,
		});
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
	});
}
