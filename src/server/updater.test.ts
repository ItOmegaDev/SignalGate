import test from "node:test";
import assert from "node:assert/strict";
import {
  Updater,
  isAllowedGitHubRemote,
  type CommandOptions,
  type CommandResult,
} from "./updater";

interface FakeState {
  head: string;
  remote: string;
  porcelain: string;
  ancestor: boolean;
  mergeFails?: boolean;
  buildFails?: boolean;
  calls: Array<{ file: string; args: string[] }>;
  restarts: number;
}

function fakeRunner(state: FakeState) {
  return async (file: string, args: string[], _options?: CommandOptions): Promise<CommandResult> => {
    state.calls.push({ file, args });
    const ok = (stdout = "") => ({ stdout, stderr: "" });

    if (file === "npm" || file === "make") {
      if (state.buildFails && args.join(" ") === "run build") {
        throw new Error("build failed");
      }
      return ok();
    }
    if (file !== "git") throw new Error(`unexpected command: ${file}`);

    const key = args.join(" ");
    if (key === "rev-parse --show-toplevel") return ok("/tmp/signalgate-test");
    if (key === "remote get-url origin")
      return ok("git@github.com:ItOmegaDev/SignalGate.git\n");
    if (key === "rev-parse HEAD") return ok(`${state.head}\n`);
    if (key === "status --porcelain") return ok(state.porcelain);
    if (args[0] === "fetch") return ok();
    if (key === "rev-parse origin/main") return ok(`${state.remote}\n`);
    if (key === "merge-base --is-ancestor HEAD origin/main") {
      if (!state.ancestor) throw new Error("not an ancestor");
      return ok();
    }
    if (key === "merge --ff-only origin/main") {
      if (state.mergeFails) throw new Error("merge failed");
      state.head = state.remote;
      return ok();
    }
    if (args[0] === "diff" && args[1] === "--name-only") {
      return ok("package-lock.json\ngateway/main.go\n");
    }
    if (args[0] === "reset" && args[1] === "--hard") {
      state.head = args[2];
      return ok();
    }
    throw new Error(`unhandled git command: ${key}`);
  };
}

function makeUpdater(state: FakeState, env: NodeJS.ProcessEnv = {}) {
  return new Updater({
    cwd: "/tmp/signalgate-test",
    env: { SIGNALGATE_UPDATE_INTERVAL_MS: "300000", ...env },
    runner: fakeRunner(state),
    logger: () => {},
    onRestart: () => {
      state.restarts += 1;
    },
  });
}

test("isAllowedGitHubRemote accepts configured GitHub remotes only", () => {
  assert.equal(isAllowedGitHubRemote("git@github.com:ItOmegaDev/SignalGate.git", "ItOmegaDev/SignalGate"), true);
  assert.equal(isAllowedGitHubRemote("https://github.com/ItOmegaDev/SignalGate", "ItOmegaDev/SignalGate"), true);
  assert.equal(isAllowedGitHubRemote("https://github.com/evilkid/SignalGate.git", "ItOmegaDev/SignalGate"), false);
  assert.equal(isAllowedGitHubRemote("git@evil.example:ItOmegaDev/SignalGate.git", "ItOmegaDev/SignalGate"), false);
});

test("applies a fast-forward GitHub update, rebuilds and requests restart", async () => {
  const state: FakeState = {
    head: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    remote: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    porcelain: "",
    ancestor: true,
    calls: [],
    restarts: 0,
  };
  const updater = makeUpdater(state);
  const status = await updater.checkAndApply();

  assert.equal(status.status, "updated");
  assert.equal(status.currentCommit, state.remote);
  assert.equal(status.updateAvailable, false);
  assert.equal(status.restartRequired, true);
  assert.equal(state.restarts, 1);

  const calls = state.calls.map((c) => `${c.file} ${c.args.join(" ")}`);
  assert.ok(calls.includes("npm ci --no-audit --no-fund"));
  assert.ok(calls.includes("npm run build"));
  assert.ok(calls.includes("make build-gateway"));
  assert.ok(calls.includes("make build-agent"));
  assert.ok(calls.includes("git merge --ff-only origin/main"));
});

test("reports up_to_date without rebuilding when remote equals head", async () => {
  const sha = "cccccccccccccccccccccccccccccccccccccccc";
  const state: FakeState = {
    head: sha,
    remote: sha,
    porcelain: "",
    ancestor: true,
    calls: [],
    restarts: 0,
  };
  const updater = makeUpdater(state);
  const status = await updater.checkAndApply();

  assert.equal(status.status, "up_to_date");
  assert.equal(status.updateAvailable, false);
  assert.equal(state.restarts, 0);
  assert.equal(state.calls.some((c) => c.file === "npm" || c.file === "make"), false);
});

test("skips update on a dirty working tree and never touches user changes", async () => {
  const state: FakeState = {
    head: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    remote: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    porcelain: " M src/local-change.ts\n",
    ancestor: true,
    calls: [],
    restarts: 0,
  };
  const updater = makeUpdater(state);
  const status = await updater.checkAndApply();

  assert.equal(status.status, "blocked");
  assert.match(status.message, /local changes/);
  assert.equal(state.calls.some((c) => c.args.join(" ").startsWith("merge")), false);
  assert.equal(state.restarts, 0);
});

test("blocks divergent local commits instead of overwriting history", async () => {
  const state: FakeState = {
    head: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    remote: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    porcelain: "",
    ancestor: false,
    calls: [],
    restarts: 0,
  };
  const updater = makeUpdater(state);
  const status = await updater.checkAndApply();

  assert.equal(status.status, "blocked");
  assert.match(status.message, /manual merge/);
  assert.equal(state.calls.some((c) => c.args.join(" ").startsWith("merge --ff-only")), false);
});

test("rolls back when the post-update build fails", async () => {
  const oldSha = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const newSha = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  const state: FakeState = {
    head: oldSha,
    remote: newSha,
    porcelain: "",
    ancestor: true,
    buildFails: true,
    calls: [],
    restarts: 0,
  };
  const updater = makeUpdater(state);
  const status = await updater.checkAndApply();

  assert.equal(status.status, "error");
  assert.match(status.message, /rolled back/);
  assert.equal(state.head, oldSha);
  assert.equal(state.restarts, 0);
  assert.ok(state.calls.some((c) => c.file === "git" && c.args.join(" ") === `reset --hard ${oldSha}`));
});

test("refuses an origin remote that is not the configured GitHub repository", async () => {
  const state: FakeState = {
    head: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    remote: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    porcelain: "",
    ancestor: true,
    calls: [],
    restarts: 0,
  };
  const updater = new Updater({
    cwd: "/tmp/signalgate-test",
    env: { SIGNALGATE_UPDATE_INTERVAL_MS: "300000" },
    runner: async (file, args, options) => {
      if (file === "git" && args.join(" ") === "remote get-url origin") {
        state.calls.push({ file, args });
        return { stdout: "git@evil.example:attacker/SignalGate.git\n", stderr: "" };
      }
      return fakeRunner(state)(file, args, options);
    },
    logger: () => {},
  });
  const status = await updater.checkAndApply();
  assert.equal(status.status, "blocked");
  assert.match(status.message, /update refused/);
  assert.equal(state.calls.some((c) => c.args[0] === "fetch"), false);
});

test("can be disabled via SIGNALGATE_AUTO_UPDATE=false", async () => {
  const state: FakeState = {
    head: "a".repeat(40),
    remote: "b".repeat(40),
    porcelain: "",
    ancestor: true,
    calls: [],
    restarts: 0,
  };
  const updater = makeUpdater(state, { SIGNALGATE_AUTO_UPDATE: "false" });
  const status = await updater.checkAndApply();
  assert.equal(status.enabled, false);
  assert.equal(status.status, "disabled");
  assert.equal(state.calls.length, 0);
});
