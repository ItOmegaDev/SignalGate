import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export interface CommandResult {
  stdout: string;
  stderr: string;
}

export interface CommandOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
}

export type CommandRunner = (
  file: string,
  args: string[],
  options?: CommandOptions,
) => Promise<CommandResult>;

export type UpdateState =
  | "disabled"
  | "idle"
  | "checking"
  | "updating"
  | "up_to_date"
  | "updated"
  | "blocked"
  | "error";

export interface UpdateStatus {
  enabled: boolean;
  repo: string;
  branch: string;
  intervalMs: number;
  status: UpdateState;
  currentCommit: string;
  remoteCommit: string;
  updateAvailable: boolean;
  restartRequired: boolean;
  message: string;
  lastCheckedAt: string | null;
  lastUpdatedAt: string | null;
  lastError: string | null;
}

export interface UpdaterOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  runner?: CommandRunner;
  onRestart?: () => void | Promise<void>;
  logger?: (line: string) => void;
  /** Overridable for tests; production always verifies the GitHub repo name. */
  remoteValidator?: (remoteUrl: string, repo: string) => boolean;
}

const BRANCH_PATTERN = /^[A-Za-z0-9._/-]+$/;
const MAX_LOG_LINES = 8;

function defaultRunner(
  file: string,
  args: string[],
  options: CommandOptions = {},
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      {
        cwd: options.cwd,
        env: options.env,
        timeout: options.timeoutMs ?? 60_000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (error) {
          const wrapped = new Error(
            `${file} ${args[0] ?? ""} failed: ${String(stderr || error.message).trim().slice(0, 400)}`,
          );
          reject(wrapped);
          return;
        }
        resolve({ stdout: String(stdout ?? ""), stderr: String(stderr ?? "") });
      },
    );
  });
}

/**
 * Accepts only the configured github.com/<owner>/<repo> remote. This prevents
 * an auto-update from silently pulling code from an attacker-controlled origin.
 */
export function isAllowedGitHubRemote(remoteUrl: string, repo: string): boolean {
  const cleaned = remoteUrl.trim().replace(/\.git$/, "").replace(/\/+$/, "");
  const normalizedRepo = repo.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  const patterns = [
    new RegExp(`^https?://(?:[^@/]+@)?github\\.com/${escapeRegex(normalizedRepo)}$`, "i"),
    new RegExp(`^ssh://(?:[^@/]+@)?github\\.com(?::\\d+)?/${escapeRegex(normalizedRepo)}$`, "i"),
    new RegExp(`^git@github\\.com:${escapeRegex(normalizedRepo)}$`, "i"),
  ];
  return patterns.some((pattern) => pattern.test(cleaned));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function shortSha(sha: string): string {
  return sha ? sha.slice(0, 7) : "";
}

function buildPathWithGo(env: NodeJS.ProcessEnv): string {
  const current = env.PATH || "";
  const candidates = [
    env.GOROOT ? path.join(env.GOROOT, "bin") : "",
    env.HOME ? path.join(env.HOME, ".local", "go", "bin") : "",
    "/usr/local/go/bin",
  ].filter(Boolean);
  const parts = current.split(path.delimiter).filter(Boolean);
  for (const dir of candidates) {
    if (!parts.includes(dir) && fs.existsSync(dir)) parts.unshift(dir);
  }
  return parts.join(path.delimiter);
}

export class Updater {
  private readonly cwd: string;
  private readonly env: NodeJS.ProcessEnv;
  private readonly run: CommandRunner;
  private readonly onRestart?: () => void | Promise<void>;
  private readonly log: (line: string) => void;
  private readonly remoteValidator: (remoteUrl: string, repo: string) => boolean;

  private readonly enabled: boolean;
  private readonly repo: string;
  private readonly branch: string;
  private readonly intervalMs: number;
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<UpdateStatus> | null = null;
  private lastLogs: string[] = [];

  private status: UpdateStatus;

  constructor(options: UpdaterOptions = {}) {
    this.cwd = options.cwd || process.cwd();
    this.env = options.env || process.env;
    this.run = options.runner || defaultRunner;
    this.onRestart = options.onRestart;
    this.log = options.logger || ((line) => console.log(`[Updater] ${line}`));
    this.remoteValidator = options.remoteValidator || isAllowedGitHubRemote;

    const autoRaw = (this.env.SIGNALGATE_AUTO_UPDATE ?? "true").trim().toLowerCase();
    this.enabled = !["0", "false", "off", "no"].includes(autoRaw);
    this.repo = (this.env.SIGNALGATE_UPDATE_REPO || "ItOmegaDev/SignalGate").trim();
    this.branch = (this.env.SIGNALGATE_UPDATE_BRANCH || "main").trim();
    const rawInterval = Number(this.env.SIGNALGATE_UPDATE_INTERVAL_MS);
    this.intervalMs =
      Number.isFinite(rawInterval) && rawInterval >= 30_000 ? Math.floor(rawInterval) : 300_000;

    this.status = {
      enabled: this.enabled && BRANCH_PATTERN.test(this.branch),
      repo: this.repo,
      branch: this.branch,
      intervalMs: this.intervalMs,
      status: this.enabled && BRANCH_PATTERN.test(this.branch) ? "idle" : "disabled",
      currentCommit: "",
      remoteCommit: "",
      updateAvailable: false,
      restartRequired: false,
      message:
        this.enabled && BRANCH_PATTERN.test(this.branch)
          ? "Waiting for first check"
          : "Automatic updates are disabled",
      lastCheckedAt: null,
      lastUpdatedAt: null,
      lastError: null,
    };
  }

  getStatus(): UpdateStatus {
    return { ...this.status };
  }

  /** Starts the startup check and the 5-minute polling loop. */
  start(initialDelayMs = 2_000): void {
    if (!this.status.enabled || this.timer) return;
    const kickoff = setTimeout(() => {
      void this.checkAndApply();
    }, initialDelayMs);
    kickoff.unref?.();
    this.timer = setInterval(() => {
      void this.checkAndApply();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  checkAndApply(): Promise<UpdateStatus> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.performCheck().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private gitArgs(args: string[]): string[] {
    return args;
  }

  private gitEnv(): NodeJS.ProcessEnv {
    return {
      ...this.env,
      GIT_TERMINAL_PROMPT: "0",
      GIT_SSH_COMMAND: this.env.GIT_SSH_COMMAND || "ssh -o BatchMode=yes",
      PATH: buildPathWithGo(this.env),
    };
  }

  private async git(args: string[], timeoutMs = 30_000): Promise<CommandResult> {
    return this.run("git", this.gitArgs(args), {
      cwd: this.cwd,
      env: this.gitEnv(),
      timeoutMs,
    });
  }

  private async command(
    file: string,
    args: string[],
    timeoutMs: number,
  ): Promise<CommandResult> {
    return this.run(file, args, {
      cwd: this.cwd,
      env: { ...this.env, PATH: buildPathWithGo(this.env) },
      timeoutMs,
    });
  }

  private setError(message: string, state: UpdateState = "error"): UpdateStatus {
    this.status = {
      ...this.status,
      status: state,
      message,
      lastCheckedAt: new Date().toISOString(),
      lastError: state === "blocked" ? null : message,
    };
    this.log(message);
    return this.getStatus();
  }

  private async performCheck(): Promise<UpdateStatus> {
    if (!this.status.enabled) return this.getStatus();

    this.status = {
      ...this.status,
      status: "checking",
      message: "Checking GitHub for updates",
      lastError: null,
      restartRequired: false,
    };
    this.lastLogs = [];

    try {
      const root = (await this.git(["rev-parse", "--show-toplevel"])).stdout.trim();
      if (!root) return this.setError("Not a git checkout; automatic updates are unavailable", "blocked");

      const remoteUrl = (await this.git(["remote", "get-url", "origin"])).stdout.trim();
      if (!this.remoteValidator(remoteUrl, this.repo)) {
        return this.setError(
          `Origin remote does not match github.com/${this.repo}; update refused`,
          "blocked",
        );
      }

      const current = (await this.git(["rev-parse", "HEAD"])).stdout.trim();
      if (!current) return this.setError("Cannot resolve current commit");

      const porcelain = (await this.git(["status", "--porcelain"])).stdout.trim();
      if (porcelain) {
        const files = porcelain.split("\n").slice(0, MAX_LOG_LINES).join(", ");
        this.status = { ...this.status, currentCommit: current };
        return this.setError(`Working tree has local changes; update skipped (${files})`, "blocked");
      }

      const refspec = `refs/heads/${this.branch}:refs/remotes/origin/${this.branch}`;
      await this.git(["fetch", "--no-tags", "origin", refspec], 45_000);
      const remote = (await this.git(["rev-parse", `origin/${this.branch}`])).stdout.trim();
      if (!remote) return this.setError(`Cannot resolve origin/${this.branch}`);

      this.status = {
        ...this.status,
        currentCommit: current,
        remoteCommit: remote,
        updateAvailable: remote !== current,
      };

      if (remote === current) {
        this.status = {
          ...this.status,
          status: "up_to_date",
          message: `Up to date at ${shortSha(current)}`,
          lastCheckedAt: new Date().toISOString(),
          lastError: null,
        };
        return this.getStatus();
      }

      try {
        await this.git(["merge-base", "--is-ancestor", "HEAD", `origin/${this.branch}`]);
      } catch {
        this.status = { ...this.status, updateAvailable: true };
        return this.setError(
          `Local branch has commits not on origin/${this.branch}; update requires manual merge`,
          "blocked",
        );
      }

      this.status = {
        ...this.status,
        status: "updating",
        message: `Updating ${shortSha(current)} -> ${shortSha(remote)}`,
        lastCheckedAt: new Date().toISOString(),
      };
      this.log(this.status.message);

      const changedResult = await this.git(["diff", "--name-only", current, remote]);
      const changedFiles = changedResult.stdout
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const lockChanged = changedFiles.some(
        (file) => file === "package.json" || file === "package-lock.json",
      );
      const goChanged = changedFiles.some(
        (file) =>
          file.startsWith("gateway/") || file.startsWith("agent/") || file === "Makefile",
      );

      await this.git(["merge", "--ff-only", `origin/${this.branch}`], 30_000);

      try {
        if (lockChanged) {
          await this.command("npm", ["ci", "--no-audit", "--no-fund"], 300_000);
        }
        await this.command("npm", ["run", "build"], 180_000);
        if (goChanged) {
          await this.command("make", ["build-gateway"], 180_000);
          await this.command("make", ["build-agent"], 180_000);
        }
      } catch (buildError) {
        const reason = buildError instanceof Error ? buildError.message : String(buildError);
        this.log(`Build failed, rolling back to ${shortSha(current)}: ${reason}`);
        try {
          await this.git(["reset", "--hard", current], 30_000);
          await this.command("npm", ["run", "build"], 180_000).catch(() => undefined);
        } catch {
          // Best effort rollback; original failure is reported below.
        }
        return this.setError(`Update build failed; rolled back (${reason})`);
      }

      this.status = {
        ...this.status,
        status: "updated",
        currentCommit: remote,
        updateAvailable: false,
        restartRequired: true,
        message: `Updated to ${shortSha(remote)}; restarting control plane`,
        lastCheckedAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
        lastError: null,
      };
      this.log(this.status.message);

      if (this.onRestart) {
        try {
          await this.onRestart();
        } catch (restartError) {
          this.log(
            `Restart hook failed: ${restartError instanceof Error ? restartError.message : String(restartError)}`,
          );
        }
      }
      return this.getStatus();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return this.setError(message.slice(0, 400));
    }
  }
}

export function createUpdater(options: UpdaterOptions = {}): Updater {
  return new Updater(options);
}
