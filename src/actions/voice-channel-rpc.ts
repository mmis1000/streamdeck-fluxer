import streamDeck, { action, type KeyAction, type KeyDownEvent } from "@elgato/streamdeck";
import { client, FluxerAction } from "../app.js";
import { ChannelType } from "../fluxer/client.js";
import { desktopVoice } from "../fluxer/desktop-voice.js";
import { voiceTitle } from "../render.js";

type Settings = {
	channelId?: string;
	/** What a key press does in the desktop app. Default: toggle. */
	press?: "toggle" | "join" | "leave";
};

/**
 * Like Voice Channel, but pressing joins or leaves the channel in the Fluxer desktop app through its local RPC
 * pipe, without bringing the app to the front. Needs a Fluxer desktop build with local RPC.
 */
@action({ UUID: "net.opland.fluxerlocal.voicerpc" })
export class VoiceChannelRpcAction extends FluxerAction<Settings> {
	protected override datasources = { voiceChannels: [ChannelType.GuildVoice, ChannelType.GroupDM, ChannelType.DM] };

	constructor() {
		super();
		// Redraw when the desktop app joins or leaves a channel (state 1, green speaker).
		desktopVoice.on("change", () => this.refresh());
	}

	protected override async draw(a: KeyAction<Settings>, s: Settings): Promise<void> {
		const id = s.channelId;
		const name = (id && client.channelName(id)?.split("›").pop()?.trim()) || "Voice";
		// State 1 (green) when the desktop app is in this channel. The text goes in the title, so the user's title
		// font settings apply and the state images stay replaceable in the Stream Deck app.
		await a.setState(id && desktopVoice.isIn(id) ? 1 : 0);
		await a.setTitle(voiceTitle(name, id ? client.membersInChannel(id) : [], client.connected));
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const { channelId: id, press = "toggle" } = ev.payload.settings;
		if (!id) return ev.action.showAlert();
		const guildId = [...client.guilds.values()].find((g) => g.channels.has(id))?.id ?? "@me";
		log.info(`press: ${press} ${guildId}/${id}`);
		if (!client.sendLocal({ op: "voice", guildId, channelId: id, action: press })) {
			log.warn("press: the Fluxer desktop app is not connected");
			await ev.action.showAlert();
		}
	}
}

const log = streamDeck.logger.createScope("voicerpc");
