#!/usr/bin/env node
/**
 * Generates the machine-readable Command Center status feed for Eduars:
 *   /mnt/ai-data2/eduars/reports/command-center/eduars-status.json
 * and a viniko-dashboard-compatible projection:
 *   /mnt/ai-data2/eduars/reports/command-center/eduars-maturity.json
 *
 * Read-only against git, freeze-register, maturity register and reports.
 * Does NOT touch viniko-dashboard or live Director services.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const REPO_DIR = process.env.EDUARS_REPO_DIR || "/mnt/ai-data2/eduars/repos/eduars-platform";
const OUT_DIR = process.env.EDUARS_CC_OUT_DIR || "/mnt/ai-data2/eduars/reports/command-center";

function git(args) {
  return execFileSync("git", ["-C", REPO_DIR, ...args], { encoding: "utf8" }).trim();
}

function readJsonFromRef(ref, relPath) {
  try {
    const raw = git(["show", ref + ":" + relPath]);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function parseWorktrees() {
  const raw = git(["worktree", "list", "--porcelain"]);
  const entries = [];
  let cur = {};
  for (const line of raw.split("\n")) {
    if (!line.trim()) {
      if (cur.path) entries.push(cur);
      cur = {};
      continue;
    }
    const [key, ...rest] = line.split(" ");
    cur[key] = rest.join(" ");
  }
  if (cur.path) entries.push(cur);
  return entries.map((e) => ({
    path: e.path,
    head: e.HEAD ? e.HEAD.slice(0, 12) : null,
    branch: e.branch ? e.branch.replace("refs/heads/", "") : "detached",
  }));
}

function listBranches() {
  const raw = git(["for-each-ref", "--format=%(refname:short)|%(objectname:short)|%(committerdate:iso-strict)|%(subject)", "refs/heads"]);
  return raw.split("\n").filter(Boolean).map((line) => {
    const [name, commit, date, ...subj] = line.split("|");
    return { name, commit, date, subject: subj.join("|") };
  });
}

function recentCommits(ref, n = 12) {
  const raw = git(["log", ref, "-n", String(n), "--format=%H|%h|%cI|%an|%s"]);
  return raw.split("\n").filter(Boolean).map((line) => {
    const [full, short, date, author, ...subj] = line.split("|");
    return { commit: full, short, date, author, subject: subj.join("|") };
  });
}

function computeTreeHash(ref) {
  return git(["rev-parse", ref + "^{tree}"]);
}

// Documented commits per track, read from git at generation time (develop).
const TRACK_COMMIT_PATHS = {
  "track-01": ["src/server", ":(exclude)src/server/live.server.ts", ":(exclude)src/server/live-http.server.ts", "migrations", "src/lib/classroom/guest-migrate.ts", "src/lib/classroom/workspace-conflict.ts", "tests/p0-1-workspace-conflict.test.ts", "tests/p0-2-auth-security.test.ts", "tests/p0-3-system-mail.test.ts", "tests/p2-guest-migration-tools.test.ts"],
  "track-02": ["src/styles", "src/components/classroom/ClassroomShell.tsx", "src/components/classroom/TeacherDashboard.tsx", "src/components/classroom/ToolHub.tsx", "src/components/classroom/ToolSplit.tsx", "src/components/classroom/PresentationView.tsx", "tests/p1-contrast.test.ts", "tests/p1-mobile-topbar.test.ts"],
  "track-03": ["src/components/tools", "src/lib/classroom/stations.ts", "src/lib/classroom/normalsider.ts", "tests/p0-4-station-plan.test.ts", "tests/p1-tool-persistence.test.ts"],
  "track-04": ["src/server/live.server.ts", "src/server/live-http.server.ts", "src/routes/api/live", "src/components/classroom/RoomLobby.tsx", "src/components/classroom/LessonLive.tsx", "src/components/classroom/StudentJoin.tsx", "public/numio", "tests/p0-5-live-rooms.test.ts", "scripts/load-live.mjs"],
  "track-05": ["src/lib/classroom/i18n.ts", "src/routes/$locale.tsx", "src/routes/$locale", "docs/I18N_VERIFICATION_LIST.md", "tests/p1-url-locale.test.ts", "tests/p1-i18n-verified.test.ts"],
  "track-06": ["docs/qa"],
};

function trackCommits(ref, id, n = 8) {
  try {
    const raw = git(["log", ref, "--no-merges", "-n", String(n), "--format=%h|%cI|%s", "--", ...TRACK_COMMIT_PATHS[id]]);
    return raw.split("\n").filter(Boolean).map((line) => {
      const [short, date, ...subj] = line.split("|");
      return { short, date, subject: subj.join("|") };
    });
  } catch {
    return [];
  }
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const developHead = git(["rev-parse", "develop"]);
  const developShort = developHead.slice(0, 7);
  const mainHead = git(["rev-parse", "main"]);
  const developTreeHash = computeTreeHash("develop");

  const maturity = readJsonFromRef("develop", "docs/maturity/product-maturity-register.json") || { modules: [], counts: {} };
  const freeze = readJsonFromRef("develop", "docs/freeze-register.json") || { builds: [] };
  const branches = listBranches();
  const worktrees = parseWorktrees();
  const commits = recentCommits("develop", 15);

  const maturityBound = {
    ...maturity,
    updated_at: new Date().toISOString(),
    commit_id: developHead,
    commit_short: developShort,
    build_id: "develop-" + developShort,
    build_hash: "git-tree:" + developTreeHash,
  };

  const statusFeed = {
    schema_version: "1.0",
    generated_at: new Date().toISOString(),
    project: "eduars-platform",
    repository: "NorthstarApS/eduars-platform",
    companion_repository: "NorthstarApS/numio",
    execution_model: {
      honest_status: "Tracks are executed sequentially or in isolated worktrees by GrokBot (and GrokBuild when quota resets). No permanent always-on background track agents are running.",
      coordination: "Director coordinates all six tracks and owns the Command Center feed, the product maturity register and the organization docs. Track 6 (Independent QA & Control) only supplies independent QA verdicts.",
      mission_source: "docs/organization/PHASE_2_MISSION_ORIGINAL.md",
      active_tracks: [
        { id: "track-01", number: 1, name: "Eduars Platform Engineer", doc: "docs/organization/TRACK_01_PLATFORM_ENGINEER.md", ownership: "Platform, security, auth, sessions, data model, guest migration, entitlements, and system mail / mail.server.ts / Brevo hardening (section 6).", status: "active", current_focus: "Conflict dialog label, station plan hydration after browser data clearing, system mail hardening with test transport, security review.", blockers: ["Real Brevo delivery and DNS (SPF/DKIM/DMARC) await separate owner approval."] },
        { id: "track-02", number: 2, name: "Eduars Design & UX Agent", doc: "docs/organization/TRACK_02_DESIGN_UX_AGENT.md", ownership: "Permanent design mission (section 8): original Eduars identity, ten design priorities from Dashboard to Student Mode.", status: "active_stage_2", current_focus: "Dashboard and tool library against the 10 Klassekassen references (quality benchmark only); desktop topbar with long email." },
        { id: "track-03", number: 3, name: "Eduars Teaching Tools Agent", doc: "docs/organization/TRACK_03_TEACHING_TOOLS_AGENT.md", ownership: "Shared drag & drop system (section 9) and finishing existing teaching tools (section 10).", status: "queued_stage_2", current_focus: "Shared drag & drop system; Eduars Board and class plan; board widget favourites (RC1 QA FAIL)." },
        { id: "track-04", number: 4, name: "Eduars Realtime & Numio Agent", doc: "docs/organization/TRACK_04_REALTIME_NUMIO_AGENT.md", ownership: "Realtime load tests (1x35, 2, 10, 25, 50 classes), evidence-based transport choice, deep Numio integration while keeping Numio standalone (section 11).", status: "queued_stage_3", current_focus: "Load test level 1 (1 class x 35 students) and deep Numio integration plan." },
        { id: "track-05", number: 5, name: "Eduars Internationalization Agent", doc: "docs/organization/TRACK_05_INTERNATIONALIZATION_AGENT.md", ownership: "da, en, de, sv, nb and /da-dk/ /en-gb/ /de-de/ /sv-se/ /nb-no/ (section 12); translations of system mail texts only, no mail infrastructure ownership.", status: "queued_stage_4", current_focus: "/sv-se/ and /nb-no/ routes; editorial QA of de/sv/nb; localized conflict dialog." },
        { id: "track-06", number: 6, name: "Eduars Independent QA & Control Agent", doc: "docs/organization/TRACK_06_INDEPENDENT_QA_CONTROL_AGENT.md", ownership: "Independent QA and control only, separated from implementing tracks; supplies verdicts to the Director.", status: "active", current_focus: "Independent QA of RC1 (release/2026-12-28-rc1)." },
      ].map((track) => ({ ...track, documented_commits: trackCommits("develop", track.id) })),
    },
    git: {
      main_commit: mainHead,
      develop_commit: developHead,
      develop_short: developShort,
      develop_tree_hash: developTreeHash,
      branches,
      worktrees,
      recent_develop_commits: commits,
    },
    release_candidates: freeze.builds || freeze.releases || freeze,
    qa_status: {
      rc1_independent_qa: (freeze.builds || []).find((b) => b.buildId === "rc1-2026-12-28-99f3f52")?.approvalStatus || "UNVERIFIED",
      rc1_developer_tests: "66/66 unit + 7/7 browser tests PASS (developer tests only; not independent QA)",
      phase2_guest_onboarding_tests: "69/69 unit + 12/12 isolated E2E PASS on 127.0.0.1:4388 (developer tests only)",
      release_ready: false,
    },
    maturity: {
      counts: maturityBound.counts,
      modules: maturityBound.modules,
      no_completion_percentage: true,
    },
    design_status: {
      reference_benchmark_dir: "/mnt/ai-data2/eduars/docs/design-references/klassekassen/",
      reference_count: 10,
      kept_out_of_git: true,
      audit_screenshots_dir: "/mnt/ai-data2/eduars/reports/2026-12-28-independent-audit/screenshots/",
    },
    github_access: {
      status: "registered",
      doc: "docs/organization/GITHUB_GOVERNANCE_AND_DEPLOY_KEYS.md",
      deploy_keys: [
        { repository: "NorthstarApS/eduars-platform", id: 174804784, title: "evo deploy", read_only: false, fingerprint: "SHA256:xNmVN03LeWtvH+cntIRYgnMXKlZRmLVWuJjOYSi6Jqk", note: "Re-registered 2026-12-28 23:21 CET after owner added workflow scope; replaces 174804082." },
        { repository: "NorthstarApS/numio", id: 174804083, title: "evo deploy", read_only: false, fingerprint: "SHA256:ulBLY/mUy+7Hb58kgpkNp28cocAClHKBBgYZDwla0tk", note: "Unchanged; numio has no .github/workflows." },
      ],
      pre_push_hook: "/mnt/ai-data2/eduars/dev/githooks/pre-push",
      pre_push_scope: "All worktrees of eduars-platform and numio; blocks pushes to main and non-fast-forward pushes. Local hook only; write deploy keys can technically push main.",
    },
    blocked_tasks: [
      { id: "blk-brevo-real", area: "Real Brevo system mails (P0.3)", reason: "Awaiting dedicated Eduars Brevo API key, SPF/DKIM on eduars.com, and approved test recipient.", action: "Provide Brevo credentials + test recipient" },
      { id: "blk-main-protection", area: "Server-side branch protection on main", reason: "GitHub Free plan does not support branch protection on private repositories. Guarded locally in all worktrees of eduars-platform and numio via /mnt/ai-data2/eduars/dev/githooks/pre-push and process rules.", action: "Optional upgrade to GitHub Pro/Team" },
    ],
    security_status: {
      hardcoded_auth_fallback_removed: true,
      live_room_teacher_token_hashed: true,
      rate_limiting_enabled: true,
      production_untouched: true,
      frozen_staging_untouched: true,
    },
    next_actions: [
      "Complete independent QA of RC1 (release/2026-12-28-rc1) and record verdict in freeze & maturity registers.",
      "Start Phase 2 Stage 2: desktop topbar fix, dashboard & Tool Hub visual lift, Eduars Board & Class Plan drag & drop.",
    ],
  };

  const statusPath = path.join(OUT_DIR, "eduars-status.json");
  const maturityPath = path.join(OUT_DIR, "eduars-maturity.json");
  fs.writeFileSync(statusPath, JSON.stringify(statusFeed, null, 2) + "\n");
  fs.writeFileSync(maturityPath, JSON.stringify(maturityBound, null, 2) + "\n");

  const hash = crypto.createHash("sha256").update(fs.readFileSync(statusPath)).digest("hex").slice(0, 16);
  console.log("Generated:", statusPath, "sha256:" + hash);
  console.log("Generated:", maturityPath);
}

main();
