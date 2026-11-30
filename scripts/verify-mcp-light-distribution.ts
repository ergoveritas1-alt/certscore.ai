import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC_CERTSCORE_MCP_NPM_VERSION, PUBLIC_CERTSCORE_MCP_VERSION } from "../apps/web/lib/public-integration-versions";

const repoRoot = process.cwd();
const packageJson = json("packages/certscore-mcp/package.json");
const EXPECTED = {
  claudeVersion: "0.2.26",
  cursorVersion: "1.0.5",
  endpoint: "https://mcp.certscore.ai/mcp/light",
  openAiVersion: "2.0.1",
  owner: "CertScore.ai, LLC",
  registryName: "ai.certscore/mcp-light",
  serverVersion: json("apps/mcp/package.json").version as string,
} as const;
const CURSOR_DISCOVERY_KEYWORDS = [
  "cookie",
  "GDPR",
  "tracker",
  "consent",
  "privacy",
  "CCPA",
  "ePrivacy",
  "website-scanner",
] as const;
const CURSOR_SKILL_DESCRIPTION_PREFIX =
  "Use this when the user asks to scan a website for cookies, trackers, consent, GDPR, CCPA, or privacy risk.";

function read(path: string) {
  return readFileSync(join(repoRoot, path), "utf8");
}

function json(path: string) {
  return JSON.parse(read(path)) as Record<string, any>;
}

function pngDimensions(path: string) {
  const bytes = readFileSync(join(repoRoot, path));
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${path} is not a PNG.`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const server = json("packages/certscore-mcp/server-light.json");
const fullServer = json("packages/certscore-mcp/server.json");
const claudeCatalog = json(".claude-plugin/marketplace.json");
const claudePlugin = json("integrations/claude-code/certscore-mcp-light/.claude-plugin/plugin.json");
const cursorCatalog = json(".cursor-plugin/marketplace.json");
const cursorPlugin = json("integrations/cursor/certscore-website-privacy-preflight/plugin.json");
const cursorMcp = json("integrations/cursor/certscore-website-privacy-preflight/mcp.json");
const cursorReadme = read("integrations/cursor/certscore-website-privacy-preflight/README.md");
const cursorSkill = read("integrations/cursor/certscore-website-privacy-preflight/skills/website-privacy-preflight/SKILL.md");
const openAiPlugin = json("integrations/openai/certscore-website-privacy-preflight/.codex-plugin/plugin.json");
const clineEntry = json("integrations/cline/certscore-mcp-light/entry.json");
const docs = [
  "docs/mcp-light-directory-submissions.md",
  "docs/mcp-light-marketplace-assets.md",
  "docs/mcp-light-submission-packets.md",
  "docs/mcp-light-install.md",
  "llms-install.md",
].map((path) => ({ path, source: read(path) }));

assert.equal(server.name, EXPECTED.registryName);
assert.equal(server.version, EXPECTED.serverVersion);
assert.equal(server.remotes?.[0]?.url, EXPECTED.endpoint);
assert.match(EXPECTED.serverVersion, /^\d+\.\d+\.\d+$/);
assert.equal(fullServer.version, packageJson.version);
assert.equal(fullServer.packages?.[0]?.version, packageJson.version);
assert.equal(PUBLIC_CERTSCORE_MCP_VERSION, EXPECTED.serverVersion);
assert.equal(PUBLIC_CERTSCORE_MCP_NPM_VERSION, packageJson.version);

assert.equal(claudeCatalog.owner?.name, EXPECTED.owner);
assert.equal(claudePlugin.author?.name, EXPECTED.owner);
assert.equal(claudePlugin.version, EXPECTED.claudeVersion);
assert.equal(cursorCatalog.owner?.name, EXPECTED.owner);
assert.equal(cursorCatalog.plugins?.[0]?.author?.name, EXPECTED.owner);
assert.equal(cursorCatalog.plugins?.[0]?.version, EXPECTED.cursorVersion);
assert.equal(cursorPlugin.author?.name, EXPECTED.owner);
assert.equal(cursorPlugin.version, EXPECTED.cursorVersion);
assert.equal(cursorCatalog.plugins?.[0]?.category, "MCP");
for (const keyword of CURSOR_DISCOVERY_KEYWORDS) {
  assert.ok(cursorCatalog.plugins?.[0]?.keywords?.includes(keyword), `Cursor catalog omits discovery keyword ${keyword}.`);
  assert.ok(cursorPlugin.keywords?.includes(keyword), `Cursor plugin omits discovery keyword ${keyword}.`);
}
assert.match(cursorSkill, new RegExp(`^description: ${CURSOR_SKILL_DESCRIPTION_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "m"));
assert.equal(cursorMcp.mcpServers?.["CertScore.ai"]?.url, EXPECTED.endpoint);
assert.doesNotMatch(JSON.stringify(cursorMcp), /CERTSCORE_API_KEY/);
assert.match(cursorReadme, /https:\/\/cursor\.com\/link\/mcp\/install\?/);
assert.match(cursorReadme, /no API key required/i);
assert.equal(openAiPlugin.author?.name, EXPECTED.owner);
assert.equal(openAiPlugin.interface?.developerName, EXPECTED.owner);
assert.equal(openAiPlugin.version, EXPECTED.openAiVersion);
assert.equal(clineEntry.author?.name, EXPECTED.owner);
assert.equal(clineEntry.id, "certscore-mcp-light");
assert.deepEqual(clineEntry.install?.args, ["certscore-light", "--transport", "streamable-http", EXPECTED.endpoint]);

for (const { path, source } of docs) {
  assert.doesNotMatch(source, /ErgoVeritas, LLC/, `${path} contains the retired publisher name.`);
  assert.match(source, new RegExp(EXPECTED.registryName.replace("/", "\\/")), `${path} omits the registry name.`);
  // Historical publication receipts keep their original versions. Current setup
  // copy must identify the repository version explicitly, not match an old receipt.
  if (["docs/mcp-light-install.md", "docs/mcp-light-marketplace-assets.md", "llms-install.md"].includes(path)) {
    assert.ok(source.includes(`Repository MCP version${path.endsWith("mcp-light-install.md") ? " |" : ":"} \`${EXPECTED.serverVersion}\``), `${path} has a stale repository version.`);
  } else {
    assert.ok(source.includes("packages/certscore-mcp/server-light.json"), `${path} must reference the release manifest separately from dated publication records.`);
  }
}

const submissionPacket = read("docs/mcp-light-submission-packets.md");
const openAiSkill = read("integrations/openai/certscore-website-privacy-preflight/skills/website-privacy-preflight/SKILL.md");
assert.match(submissionPacket, /OpenAI package is `2\.0\.1`/);
assert.doesNotMatch(submissionPacket, /OpenAI package is `1\.0\.0`/);
for (const requiredTerm of ["gpcResponse", "postAcceptObservation", "postRefusalObservation"]) {
  assert.match(openAiSkill, new RegExp(requiredTerm), `OpenAI skill omits ${requiredTerm}.`);
}
assert.match(JSON.stringify(openAiPlugin), /GPC/i);
assert.match(JSON.stringify(openAiPlugin), /Accept/i);
assert.match(JSON.stringify(openAiPlugin), /Reject/i);
assert.doesNotMatch(submissionPacket, /cannot accept consent/i);
assert.match(read("integrations/kilo-code/certscore-mcp-light/MCP.yaml"), /^author: CertScore\.ai, LLC$/m);
assert.match(read("apps/web/public/llms.txt"), /Official MCP Registry name: ai\.certscore\/mcp-light/);
assert.ok(read("apps/web/public/llms-full.txt").includes(`current hosted MCP version is \`${EXPECTED.serverVersion}\``));

assert.deepEqual(pngDimensions("apps/web/public/certscore-mark-dark.png"), { width: 512, height: 512 });
assert.deepEqual(pngDimensions("apps/web/public/certscore-mark-light.png"), { width: 512, height: 512 });
assert.deepEqual(pngDimensions("apps/web/public/images/mcp-directory/certscore-mcp-light-cline-400.png"), { width: 400, height: 400 });
assert.deepEqual(pngDimensions("apps/web/public/images/releases/mcp-light-social-card.png"), { width: 1200, height: 630 });

console.log(JSON.stringify({
  event: "mcp_light_distribution_check.passed",
  packages: {
    claude: EXPECTED.claudeVersion,
    cursor: EXPECTED.cursorVersion,
    openai: EXPECTED.openAiVersion,
    server: EXPECTED.serverVersion,
  },
  publisher: EXPECTED.owner,
  registryName: EXPECTED.registryName,
}, null, 2));
