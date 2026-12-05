import { execFile } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync, readdirSync, readFileSync, unwatchFile, watchFile } from "node:fs";
import { dirname, join } from "node:path";
import streamDeck from "@elgato/streamdeck";

/**
 * Which voice channel the Fluxer desktop app (not a browser tab) is in. Fluxer desktop builds with the
 * local voice state file write `voice-state.json` to their data folder; the gateway can't tell clients apart.
 */
export interface DesktopVoiceState {
	/** A desktop build that writes the file is running. */
	running: boolean;
	connected: boolean;
	guildId: string | null;
	channelId: string | null;
	selfMute: boolean;
	selfDeaf: boolean;
}

const FILE_NAME = "voice-state.json";
const POLL_MS = 1000;
const RESCAN_MS = 30_000;
const log = streamDeck.logger.createScope("desktop-voice");

const DISCONNECTED: DesktopVoiceState = { running: false, connected: false, guildId: null, channelId: null, selfMute: false, selfDeaf: false };

class DesktopVoiceWatcher extends EventEmitter<{ change: [DesktopVoiceState] }> {
	state: DesktopVoiceState = DISCONNECTED;
	private file: string | null = null;
	private started = false;

	start(): void {
		if (this.started) return;
		this.started = true;
		void this.rescan();
		setInterval(() => void this.rescan(), RESCAN_MS).unref();
		// The file may be stale after a crash, so re-check that its writer is still alive.
		setInterval(() => this.read(), RESCAN_MS / 3).unref();
	}

	/** True when the desktop app is connected to this channel. */
	isIn(channelId: string): boolean {
		return this.state.connected && this.state.channelId === channelId;
	}

	private async rescan(): Promise<void> {
		const found = await locateStateFile();
		if (found === this.file) return;
		if (this.file) unwatchFile(this.file);
		this.file = found;
		log.info(found ? `watching ${found}` : "no Fluxer desktop voice-state.json found");
		if (found) watchFile(found, { interval: POLL_MS }, () => this.read());
		this.read();
	}

	private read(): void {
		let next = DISCONNECTED;
		if (this.file && existsSync(this.file)) {
			try {
				const raw = JSON.parse(readFileSync(this.file, "utf8")) as Partial<DesktopVoiceState> & { pid?: number };
				if (isAlive(raw.pid)) {
					const connected = !!raw.connected && typeof raw.channelId === "string";
					next = {
						running: true,
						connected,
						guildId: connected ? (raw.guildId ?? null) : null,
						channelId: connected ? (raw.channelId ?? null) : null,
						// Mute and deafen apply even outside a call, so they are read whether or not it is connected.
						selfMute: !!raw.selfMute,
						selfDeaf: !!raw.selfDeaf,
					};
				}
			} catch {
				// Mid-write or malformed: keep the last known state until the next change.
				return;
			}
		}
		if (JSON.stringify(next) === JSON.stringify(this.state)) return;
		this.state = next;
		this.emit("change", next);
	}
}

function isAlive(pid: number | undefined): boolean {
	if (typeof pid !== "number") return true;
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

/** The exe registered for fluxer:// links, from the per-user protocol registration. */
function protocolExe(): Promise<string | null> {
	return new Promise((resolve) => {
		execFile("reg", ["query", "HKCU\\Software\\Classes\\fluxer\\shell\\open\\command", "/ve"], { windowsHide: true }, (err, out) => {
			if (err) return resolve(null);
			const m = /REG_SZ\s+"([^"]+)"/.exec(out) ?? /REG_SZ\s+(\S+)/.exec(out);
			resolve(m?.[1] ?? null);
		});
	});
}

/** Newest voice-state.json among the data folders of the registered (portable) build and an installed one. */
async function locateStateFile(): Promise<string | null> {
	const candidates: string[] = [];
	const exe = await protocolExe();
	if (exe) {
		const data = join(dirname(exe), "data");
		if (existsSync(data)) for (const d of readdirSync(data)) candidates.push(join(data, d, FILE_NAME));
	}
	const appData = process.env.APPDATA;
	if (appData) for (const d of ["Fluxer", "fluxer", "fluxer-distro"]) candidates.push(join(appData, d, FILE_NAME));
	return candidates.find((p) => existsSync(p)) ?? null;
}

export const desktopVoice = new DesktopVoiceWatcher();
