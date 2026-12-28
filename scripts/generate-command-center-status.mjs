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
      active_tracks: [
        { id: "track-01", name: "Platform, Data Model, Persistence, Auth & Security", status: "active", current_focus: "Guest migration & empty-account onboarding verified and fixed; conflict dialog label next." },
        { id: "track-02", name: "Design System, UX & Classroom/Studio/Student Mode", status: "queued_stage_2", current_focus: "Desktop topbar overlap, dashboard & tool library lift against 10 Klassekassen references." },
        { id: "track-03", name: "Teaching Tools, Eduars Board & Class Plan (Drag & Drop)", status: "queued_stage_2", current_focus: "Eduars Board & Class Plan drag & drop." },
        { id: "track-04", name: "Live Rooms, Realtime Load Test & Teacher Remote Prep", status: "queued_stage_3", current_focus: "290-client evo load test and polling optimization." },
        { id: "track-05", name: "Internationalization (da/en/de/sv/nb) & System Mail (Brevo)", status: "blocked_partial", current_focus: "Brevo real delivery blocked on owner API key/DNS/test recipient; de/sv/nb editorial QA in stage 4." },
        { id: "track-06", name: "Numio Integration, Independent QA, Maturity & Command Center", status: "active", current_focus: "RC1 independent QA running in parallel worker; maturity register and Command Center feed live." },
      ],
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
      rc1_independent_qa: "running_in_parallel_worker",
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
    blocked_tasks: [
      { id: "blk-github-evo", area: "GitHub autonomy on evo", reason: "Two ed25519 deploy keys prepared on evo; awaiting owner approval to register public keys on NorthstarApS/eduars-platform and NorthstarApS/numio.", action: "Approve deploy key registration" },
      { id: "blk-brevo-real", area: "Real Brevo system mails (P0.3)", reason: "Awaiting dedicated Eduars Brevo API key, SPF/DKIM on eduars.com, and approved test recipient.", action: "Provide Brevo credentials + test recipient" },
      { id: "blk-main-protection", area: "Server-side branch protection on main", reason: "GitHub Free plan does not support branch protection on private repositories. Guarded locally via .githooks/pre-push and process rules.", action: "Optional upgrade to GitHub Pro/Team" },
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
      "Owner approval to register evo deploy keys on GitHub (NorthstarApS/eduars-platform and NorthstarApS/numio).",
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
