// commitlint-config-mbologna: the commit rules of every repository under
// mbologna, on GitHub, Codeberg and GitLab. The dotfiles install this file as
// ~/.commitlintrc.mjs, which the global commit-msg hook falls back to; a
// repository config extends it (`extends: ["mbologna"]`) and adds only its
// scopes; CI lints every pull request commit with it (bin/commitlint-range,
// the action, the GitLab image).
//
// The base is the official @commitlint/config-conventional; only the rules
// below deviate from it, each with its reason.
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const PRESET = "@commitlint/config-conventional";

// Every commitlint CLI ships config-conventional as a dependency (Homebrew's
// formula bundles it, CI installs it from a lockfile), but extending it by
// name fails from $HOME, where node finds no node_modules. Resolve it next to
// the running CLI first, then next to this file (an npm install of this
// package), then from the cwd.
function resolvePreset() {
  const bases = [];
  try {
    bases.push(realpathSync(process.argv[1]));
  } catch {
    // not run from a CLI script
  }
  bases.push(fileURLToPath(import.meta.url), `${process.cwd()}/`);
  for (const base of bases) {
    try {
      return createRequire(base).resolve(PRESET);
    } catch {
      // try the next base
    }
  }
  throw new Error(
    `cannot resolve ${PRESET} from the commitlint CLI, ${bases.slice(1).join(" or ")}`
  );
}

// No attribution trailers: a commit is its author's own work, whatever tools
// or people helped. Any Co-authored-by line (a pairing partner, a bot, an AI
// tool, or the one a forge adds when it squashes someone else's commits) and
// a "Generated with/by" line naming an AI tool.
const AI_TOOL =
  /\b(copilot|claude|anthropic|openai|chatgpt|gemini|cursor|codex|aider)\b/i;
const CO_AUTHOR = /^co-authored-by:/i;
const GENERATED = /^(🤖\s*)?generated (with|by)\b/i;

function noAttributionTrailers({ raw }) {
  const offending = (raw ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) =>
        !line.startsWith("#") &&
        (CO_AUTHOR.test(line) || (GENERATED.test(line) && AI_TOOL.test(line)))
    );
  return [
    offending.length === 0,
    `remove the attribution line${offending.length > 1 ? "s" : ""}: ${offending.join(" | ")}`,
  ];
}

// Renovate's update headers: the shared preset's wording `update <topic>
// from <old> to <new> (<type>)`, which image-cve-alert reads to fast-track CVE
// fixes, and Renovate's own `update <dep> Docker tag to <new>` where a
// repository's config words it. A long image tag runs one to 93 characters,
// so they may use config-conventional's own 100; every other header keeps 72.
// The types are the preset's: chore or fix for what ships, ci for tooling,
// build(dev-deps) for dev dependencies. The optional ` (#N)` is
// image-cve-alert's merge commit for an expedited fix, titled fix(security).
const RENOVATE_UPDATE =
  /^(chore|fix|build|ci)\((deps|dev-deps|security)\): update \S+.* to \S+( \(\w+\))?( \(#\d+\))?$/;

function humanHeaderMaxLength({ header }, _when = "always", max = 72) {
  const h = header ?? "";
  return [
    RENOVATE_UPDATE.test(h) || h.length <= max,
    `header must not be longer than ${max} characters (Renovate's update headers may run to 100)`,
  ];
}

// The body lines of a Renovate group update (`chore(deps): update
// dependencies (maintenance)`): the shared preset lists each update on a
// line of its own, `- <package> from <old> to <new>`, marked ` [tooling]` or
// ` [dev]` when it ships nothing to a user, which auto-release
// reads for the release notes. A long package name or two Go pseudo-versions
// run past 72, and a line Renovate wrote cannot be rewrapped, so such lines
// may use config-conventional's own 100; every other body line keeps 72.
const RENOVATE_COMMIT = /^(chore|fix|build|ci)\((deps|dev-deps|security)\): update /;
const RENOVATE_BODY_LINE = /^- \S+ from \S+ to \S+( \(\w+\))?( \[(tooling|dev)\])?$/;

function humanBodyMaxLineLength({ header, body }, _when = "always", max = 72) {
  const renovate = RENOVATE_COMMIT.test(header ?? "");
  const long = (body ?? "")
    .split("\n")
    .filter((line) => line.length > max && !(renovate && RENOVATE_BODY_LINE.test(line)));
  return [
    long.length === 0,
    `body lines must not be longer than ${max} characters (Renovate's update lines may run to 100)`,
  ];
}

export default {
  extends: [resolvePreset()],
  // commitlint keeps one inline plugin object: a repo config that adds plugin
  // rules of its own replaces these
  plugins: [
    {
      rules: {
        "no-attribution-trailers": noAttributionTrailers,
        "human-header-max-length": humanHeaderMaxLength,
        "human-body-max-line-length": humanBodyMaxLineLength,
      },
    },
  ],
  helpUrl: "https://www.conventionalcommits.org/en/v1.0.0/",
  rules: {
    // git and GitHub convention (GitHub truncates longer titles): 72, except
    // Renovate's update headers, which keep the preset's 100 (see above)
    "header-max-length": [2, "always", 100],
    "human-header-max-length": [2, "always", 72],
    // git log indents bodies by 4 columns, so 72 fits 80, except the update
    // lines of Renovate's group commits, which keep the preset's 100 (see
    // above)
    "body-max-line-length": [2, "always", 100],
    "human-body-max-line-length": [2, "always", 72],
    // Preset warning, off: a wrapped body line starting with `word: ` parses
    // as a trailer token, so it only ever fired as a false positive
    "footer-leading-blank": [0],
    // Scopes are project-specific: fix the case, leave the values to repos
    "scope-case": [2, "always", "lower-case"],
    "no-attribution-trailers": [2, "always"],
  },
};
