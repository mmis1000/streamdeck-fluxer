import { spawn } from "node:child_process";

/**
 * Hands a custom-scheme URL (fluxer://…) to Windows' registered protocol handler. Stream Deck's openUrl
 * only opens web URLs, so fluxer:// links sent through it never reach the Fluxer app.
 */
export function openProtocolUrl(url: string): Promise<void> {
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
