import { spawn } from "node:child_process";

export function openInBrowser(url: string): Promise<boolean> {
  // Strict safety check: only ever launch local loopback URL
  if (!/^http:\/\/127\.0\.0\.1:\d{1,5}(\/.*)?$/.test(url)) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const platform = process.platform;
    let cmd: string;
    let args: string[];

    if (platform === "win32") {
      cmd = "cmd";
      args = ["/c", "start", "", url];
    } else if (platform === "darwin") {
      cmd = "open";
      args = [url];
    } else {
      cmd = "xdg-open";
      args = [url];
    }

    try {
      const child = spawn(cmd, args, {
        detached: true,
        stdio: "ignore",
        windowsHide: true
      });
      child.once("error", () => resolve(false));
      child.unref();
      resolve(true);
    } catch {
      resolve(false);
    }
  });
}
