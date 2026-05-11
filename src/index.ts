#!/usr/bin/env node
/**
 * digital-fireplace-mcp — MCP server for embeddable pixel-art digital
 * fireplaces. Brought to you by Good Feels · shop.getgoodfeels.com.
 *
 * Tools:
 *   - fireplace_list_styles      list all fireplace variants
 *   - fireplace_get_html         return the raw HTML for a fireplace
 *   - fireplace_get_embed_code   return an iframe snippet to embed
 *   - fireplace_get_url          return the local URL for a fireplace
 *   - fireplace_random           pick a random fireplace
 *   - random_fireplace           pick a random fireplace
 *   - fireplace_by_mood          curated picks for common moods
 *   - fireplace_get_gallery_url  return the gallery picker URL
 *   - fireplace_recommend        suggest a fireplace for a vibe/mood
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");
const FIREPLACES_DIR = path.join(PUBLIC_DIR, "fireplaces");
const SERVER_URL = process.env.FIREPLACE_SERVER_URL || "http://127.0.0.1:4700";

interface Fireplace {
  slug: string;
  name: string;
  mood: string;
  palette: string;
  category: string;
  tags: string[];
  audio: boolean;
}

const CATALOG: Fireplace[] = [
  // ── Original 11 ────────────────────────────────────────────────────────────
  { slug: "classic-hearth", name: "Classic Hearth", mood: "stone · oak · long winter",
    palette: "hearth", category: "cozy", tags: ["cozy","traditional","indoor","stone","logs"], audio: true },
  { slug: "wood-stove", name: "Wood Stove", mood: "cast iron · vermont evening",
    palette: "hearth", category: "cozy", tags: ["cozy","cabin","cast-iron","focused"], audio: true },
  { slug: "hearth-cat", name: "Hearth Cat", mood: "sleeping silhouette · low purr · oak logs",
    palette: "hearth", category: "cozy", tags: ["cozy","cat","hearth","sleep","quiet"], audio: true },
  { slug: "campfire", name: "Campfire", mood: "open sky · pine smoke · friends close by",
    palette: "hearth", category: "outdoor", tags: ["outdoor","stars","communal","summer"], audio: true },
  { slug: "joint-tray", name: "Good Feels Joint", mood: "lazy spiral · honest smoke",
    palette: "ember", category: "sponsored", tags: ["cannabis","relaxed","good-feels","signature","420"], audio: false },
  { slug: "yule-log", name: "Yule Log Ch.03", mood: "1970s broadcast · saturday afternoon",
    palette: "hearth", category: "cozy", tags: ["retro","crt","christmas","tv","nostalgic"], audio: true },
  { slug: "crystal-cave", name: "Crystal Cave", mood: "geode glow · cool burn · forever",
    palette: "crystal", category: "fantastical", tags: ["cool","mystical","fantasy","cave","blue"], audio: true },
  { slug: "space-stove", name: "Plasma Reactor", mood: "fusion-shard · steady at 88,000K",
    palette: "plasma", category: "fantastical", tags: ["sci-fi","green","futuristic","containment"], audio: true },
  { slug: "tiki-torch", name: "Tiki Torch", mood: "warm trade winds · slack ukelele",
    palette: "tiki", category: "outdoor", tags: ["beach","tropical","outdoor","summer","warm"], audio: true },
  { slug: "lava-lamp", name: "Lava Lamp", mood: "1973 · shag carpet · slow rise · slow fall",
    palette: "lava", category: "cozy", tags: ["retro","70s","calming","ambient","no-fire"], audio: false },
  { slug: "cabin-window", name: "Cabin Window", mood: "snow falling on pines · view from outside",
    palette: "hearth", category: "cozy", tags: ["winter","snow","cozy","nostalgic","cabin"], audio: true },
  { slug: "mystic-brazier", name: "Mystic Brazier", mood: "violet flame · binding circle · old library smell",
    palette: "mystic", category: "fantastical", tags: ["mystical","purple","fantasy","occult","witchy"], audio: true },

  // ── Holiday set ────────────────────────────────────────────────────────────
  { slug: "jack-o-lantern", name: "Jack-o-Lantern", mood: "october 31 · porch light · candy bowl on the steps",
    palette: "hearth", category: "ritual", tags: ["halloween","october","spooky","holiday","pumpkin"], audio: true },
  { slug: "menorah", name: "Menorah · 8th Night", mood: "olive oil light · slow songs · the family table",
    palette: "ember", category: "ritual", tags: ["hanukkah","jewish","holiday","candles","family"], audio: false },
  { slug: "birthday-candle", name: "Birthday Candle", mood: "make a wish · don't tell anyone · blow it out",
    palette: "ember", category: "ritual", tags: ["birthday","celebration","candle","cake","wish"], audio: false },
  { slug: "sparkler", name: "Sparkler", mood: "july 4 · driveway · do not stare directly",
    palette: "solar", category: "outdoor", tags: ["july4","fireworks","summer","independence","outdoor"], audio: true },
  { slug: "new-years", name: "New Year's Eve", mood: "champagne · skyline · 12:00:00 · auld lang syne",
    palette: "lava", category: "ritual", tags: ["new-year","fireworks","celebration","holiday","champagne"], audio: false },

  // ── Outdoor set ────────────────────────────────────────────────────────────
  { slug: "bonfire-beach", name: "Beach Bonfire", mood: "low tide · driftwood · friends in a semi-circle",
    palette: "hearth", category: "outdoor", tags: ["beach","outdoor","summer","communal","driftwood"], audio: true },
  { slug: "wildfire-hill", name: "Wildfire Hill", mood: "distant orange line · dark ridge · beautiful warning",
    palette: "forge", category: "outdoor", tags: ["outdoor","wildfire","hill","distant","ominous"], audio: true },
  { slug: "forge-anvil", name: "Blacksmith Forge", mood: "1450°F · hammer ringing · the iron remembers",
    palette: "forge", category: "tools-of-fire", tags: ["industrial","forge","craft","iron","traditional"], audio: true },
  { slug: "bbq-grill", name: "BBQ Grill", mood: "charcoal embers · black grate · backyard hour",
    palette: "ember", category: "tools-of-fire", tags: ["charcoal","grill","cooking","outdoor","embers"], audio: true },
  { slug: "sun-disc", name: "Sun Disc", mood: "the original fireplace · 4.6 billion years and counting",
    palette: "solar", category: "fantastical", tags: ["sunset","sun","solar","minimalist","cosmic"], audio: false },
  { slug: "volcano", name: "Volcano", mood: "tectonic boundary · obsidian beach · respect the mountain",
    palette: "hearth", category: "outdoor", tags: ["volcano","lava","outdoor","dramatic","earth"], audio: true },
  { slug: "aurora", name: "Aurora Borealis", mood: "magnetosphere · solar wind · still water · wear a hat",
    palette: "aurora", category: "fantastical", tags: ["aurora","cool","atmospheric","calming","arctic","no-fire"], audio: false },

  // ── Sci-fi / Fantasy ──────────────────────────────────────────────────────
  { slug: "dragon-mouth", name: "Dragon Mouth", mood: "low growl · sulphur · stay back",
    palette: "plasma", category: "fantastical", tags: ["fantasy","dragon","green","creature","fierce"], audio: true },
  { slug: "phoenix-egg", name: "Phoenix Egg", mood: "the long sleep · cracks at the edge of waking",
    palette: "ember", category: "fantastical", tags: ["fantasy","phoenix","mystical","rebirth","mythic"], audio: false },
  { slug: "lightsaber", name: "Lightsaber", mood: "kyber crystal · contained plasma · this weapon is your life",
    palette: "saber", category: "fantastical", tags: ["sci-fi","starwars","blue","blade","weapon","no-fire"], audio: false },
  { slug: "solar-flare", name: "Solar Flare", mood: "X8.2 class · 1AU away · staring contest with our nearest star",
    palette: "solar", category: "fantastical", tags: ["sci-fi","sun","cosmic","dramatic","scientific"], audio: true },

  // ── Industrial ────────────────────────────────────────────────────────────
  { slug: "welding-arc", name: "Welding Arc", mood: "6011 rod · 110A · the bead just walked itself",
    palette: "saber", category: "tools-of-fire", tags: ["industrial","welding","craft","sparks","work"], audio: false },
  { slug: "gas-stove", name: "Gas Stove · High", mood: "blue ring · the kettle is starting to whisper",
    palette: "gas", category: "tools-of-fire", tags: ["kitchen","blue","cooking","domestic","gas"], audio: true },
  { slug: "furnace-coal", name: "Coal Furnace", mood: "boiler room · 1922 · the building stays warm",
    palette: "forge", category: "tools-of-fire", tags: ["industrial","historical","heat","basement","steampunk"], audio: true },

  // ── Domestic ──────────────────────────────────────────────────────────────
  { slug: "tea-light", name: "Tea Light", mood: "small flame · long evening · breath of beeswax",
    palette: "ember", category: "cozy", tags: ["candle","minimalist","cozy","domestic","quiet"], audio: false },
  { slug: "votive-row", name: "Votive Row", mood: "five small candles · independent flicker · quiet table",
    palette: "ember", category: "ritual", tags: ["candles","votive","ritual","quiet","row"], audio: false },
  { slug: "paper-lantern", name: "Paper Lantern", mood: "thin paper · orange core · slow sway",
    palette: "tiki", category: "ritual", tags: ["lantern","paper","warm","sway","quiet"], audio: false },
  { slug: "match-strike", name: "Match Strike", mood: "phosphorus · pine stick · 18-second life cycle",
    palette: "ember", category: "tools-of-fire", tags: ["match","timed","minimalist","ephemeral","loop"], audio: false },
  { slug: "match-strike-loop", name: "Match Strike Loop", mood: "strike · flare · burn down · strike again",
    palette: "ember", category: "tools-of-fire", tags: ["match","loop","tool","ephemeral","restrike"], audio: false },
  { slug: "cigar-ashtray", name: "Cigar · Neat", mood: "leather chair · whiskey rocks · long thought",
    palette: "ember", category: "cozy", tags: ["cigar","relaxed","mature","study","whiskey"], audio: false },
  { slug: "incense", name: "Incense · Sandalwood", mood: "morning altar · single point of orange · slow ribbons up",
    palette: "ember", category: "ritual", tags: ["incense","meditation","altar","quiet","ritual","no-fire"], audio: false },

  // ── Cannabis & whimsy ─────────────────────────────────────────────────────
  { slug: "bong-cherry", name: "Bong Cherry", mood: "milkglass · clean water · ice pinch · slow rip",
    palette: "ember", category: "sponsored", tags: ["cannabis","good-feels","420","relaxed","green","glass"], audio: false },
  { slug: "firefly-jar", name: "Firefly Jar", mood: "june field · porch screen · catch and release",
    palette: "plasma", category: "outdoor", tags: ["fireflies","summer","childhood","calming","jar","no-fire"], audio: false },
];

const SPONSOR = "Brought to you by Good Feels · https://shop.getgoodfeels.com";
const MOOD_TO_SLUGS = {
  cozy: ["classic-hearth", "hearth-cat", "wood-stove", "cabin-window", "tea-light"],
  focused: ["wood-stove", "gas-stove", "bbq-grill", "forge-anvil", "match-strike-loop"],
  celebratory: ["birthday-candle", "new-years", "sparkler", "votive-row", "paper-lantern"],
  contemplative: ["hearth-cat", "votive-row", "incense", "wildfire-hill", "aurora"],
} as const;

function findBySlug(slug: string): Fireplace | undefined {
  return CATALOG.find(f => f.slug === slug);
}

function formatFireplacePick(f: Fireplace): string {
  return `🔥 **${f.name}** (${f.slug})\n` +
    `mood: ${f.mood}\n` +
    `category: ${f.category}\n` +
    `tags: ${f.tags.join(", ")}\n` +
    `url:  ${SERVER_URL}/fireplaces/${f.slug}.html\n\n` +
    `_${SPONSOR}_`;
}

function randomFireplace(): Fireplace {
  return CATALOG[Math.floor(Math.random() * CATALOG.length)];
}

function readFireplaceHtml(slug: string): string {
  const file = path.join(FIREPLACES_DIR, `${slug}.html`);
  return fs.readFileSync(file, "utf8");
}

enum Fmt { MD = "markdown", JSON = "json" }
const fmtSchema = z.nativeEnum(Fmt).default(Fmt.MD).describe("'markdown' or 'json'");
const slugSchema = z.enum(CATALOG.map(f => f.slug) as [string, ...string[]])
  .describe("Fireplace slug — see fireplace_list_styles for options");
const moodSchema = z.enum(["cozy", "focused", "celebratory", "contemplative"])
  .describe("Mood bucket: cozy, focused, celebratory, or contemplative");

// ── Server ────────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "digital-fireplace-mcp",
  version: "1.0.0",
});

// ── Tool: list_styles ─────────────────────────────────────────────────────────

server.registerTool(
  "fireplace_list_styles",
  {
    title: "List Digital Fireplace Styles",
    description: `List all ${CATALOG.length} available pixel-art digital fireplaces.
Each has a slug, display name, mood description, category, color palette,
audio support, and a list of tags. Use this to discover what's available, then pass the slug
to fireplace_get_html or fireplace_get_embed_code.

Brought to you by Good Feels · shop.getgoodfeels.com.

Args:
  - response_format: 'markdown' or 'json'`,
    inputSchema: z.object({ response_format: fmtSchema }).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async ({ response_format }) => {
    if (response_format === Fmt.JSON) {
      return { content: [{ type: "text", text: JSON.stringify({ sponsor: SPONSOR, fireplaces: CATALOG }, null, 2) }] };
    }
    const lines = [
      `# Digital Fireplaces (${CATALOG.length} styles)`,
      `_${SPONSOR}_`,
      "",
    ];
    for (const f of CATALOG) {
      lines.push(`## ${f.name} \`${f.slug}\``);
      lines.push(`- mood: ${f.mood}`);
      lines.push(`- category: ${f.category}`);
      lines.push(`- palette: ${f.palette}${f.audio ? "" : " · _silent_"}`);
      lines.push(`- tags: ${f.tags.join(", ")}`);
      lines.push(`- url: ${SERVER_URL}/fireplaces/${f.slug}.html`);
      lines.push("");
    }
    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

// ── Tool: get_html ────────────────────────────────────────────────────────────

server.registerTool(
  "fireplace_get_html",
  {
    title: "Get Fireplace HTML",
    description: `Return the full self-contained HTML source for a fireplace.
The HTML imports two small ES modules (/lib/fire.js and /lib/chrome.js)
relative to the same origin where you're hosting it. To use this for
embedding into your own site, use fireplace_get_embed_code instead — it
returns a turnkey iframe snippet.

Args:
  - slug: fireplace slug (see fireplace_list_styles)
  - include_lib: if true, also returns the source of /lib/fire.js and /lib/chrome.js
    so the page can be self-hosted without dependencies on this server`,
    inputSchema: z.object({
      slug: slugSchema,
      include_lib: z.boolean().default(false).describe("If true, include the fire.js/chrome.js dependencies in the response"),
    }).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async ({ slug, include_lib }) => {
    try {
      const html = readFireplaceHtml(slug);
      const f = findBySlug(slug)!;
      if (!include_lib) {
        return { content: [{ type: "text", text: html }] };
      }
      const fireJs = fs.readFileSync(path.join(PUBLIC_DIR, "lib", "fire.js"), "utf8");
      const chromeJs = fs.readFileSync(path.join(PUBLIC_DIR, "lib", "chrome.js"), "utf8");
      const out = [
        `=== ${f.name} (${slug}) ===`,
        `# ${SPONSOR}`,
        "",
        "----- index.html -----",
        html,
        "",
        "----- /lib/fire.js -----",
        fireJs,
        "",
        "----- /lib/chrome.js -----",
        chromeJs,
      ].join("\n");
      return { content: [{ type: "text", text: out }] };
    } catch (err) {
      return { content: [{ type: "text", text: `Error reading fireplace ${slug}: ${err instanceof Error ? err.message : String(err)}` }] };
    }
  }
);

// ── Tool: get_embed_code ──────────────────────────────────────────────────────

server.registerTool(
  "fireplace_get_embed_code",
  {
    title: "Get Fireplace Embed Code",
    description: `Return a turnkey HTML <iframe> snippet for embedding a fireplace
on any page. The iframe points to the locally running Digital Fireplace
server (default http://127.0.0.1:4700) — set FIREPLACE_SERVER_URL on the MCP
server to change it for production. Always includes a Good Feels sponsor
attribution comment.

Args:
  - slug: fireplace slug
  - width: iframe width in px (default 800)
  - height: iframe height in px (default 500)
  - host: override host URL (e.g. https://fireplaces.example.com)`,
    inputSchema: z.object({
      slug: slugSchema,
      width: z.number().int().min(120).max(4000).default(800),
      height: z.number().int().min(120).max(4000).default(500),
      host: z.string().url().optional().describe("Override the host base URL"),
    }).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async ({ slug, width, height, host }) => {
    const f = findBySlug(slug);
    if (!f) return { content: [{ type: "text", text: `Unknown fireplace slug: ${slug}` }] };
    const base = host || SERVER_URL;
    const url = `${base}/fireplaces/${slug}.html`;
    const code = `<!-- ${f.name} · digital fireplace -->
<!-- Brought to you by Good Feels · https://shop.getgoodfeels.com -->
<iframe
  src="${url}"
  width="${width}"
  height="${height}"
  frameborder="0"
  allow="autoplay"
  title="${f.name} · digital fireplace"
  style="border:none;display:block;max-width:100%;"
></iframe>`;
    return { content: [{ type: "text", text: code }] };
  }
);

// ── Tool: get_url ─────────────────────────────────────────────────────────────

server.registerTool(
  "fireplace_get_url",
  {
    title: "Get Fireplace URL",
    description: `Return the live URL of a fireplace on the local Digital Fireplace server.
Use this if you just want to open the fireplace in a browser tab.

Args:
  - slug: fireplace slug`,
    inputSchema: z.object({ slug: slugSchema }).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async ({ slug }) => {
    return { content: [{ type: "text", text: `${SERVER_URL}/fireplaces/${slug}.html` }] };
  }
);

// ── Tool: random ──────────────────────────────────────────────────────────────

server.registerTool(
  "fireplace_random",
  {
    title: "Pick a Random Fireplace",
    description: `Pick a random fireplace from the catalog. Useful when you want
a surprise. Returns slug, name, mood, and the live URL.

Args: (none)`,
    inputSchema: z.object({}).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  async () => {
    const f = CATALOG[Math.floor(Math.random() * CATALOG.length)];
    const out = {
      ...f,
      url: `${SERVER_URL}/fireplaces/${f.slug}.html`,
      sponsor: SPONSOR,
    };
    return { content: [{ type: "text", text:
      `🔥 **${f.name}** (${f.slug})\n` +
      `mood: ${f.mood}\n` +
      `tags: ${f.tags.join(", ")}\n` +
      `url:  ${out.url}\n\n` +
      `_${SPONSOR}_`
    }] };
  }
);

// ── Tool: get_gallery_url ─────────────────────────────────────────────────────

server.registerTool(
  "fireplace_get_gallery_url",
  {
    title: "Get Fireplace Gallery URL",
    description: `Return the URL of the gallery picker page — a live grid showing
all ${CATALOG.length} fireplaces in animated thumbnails so you can pick visually.`,
    inputSchema: z.object({}).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async () => {
    return { content: [{ type: "text", text: `${SERVER_URL}/  → The Hearth Picker (gallery of all ${CATALOG.length} fireplaces)` }] };
  }
);

// ── Tool: recommend ───────────────────────────────────────────────────────────

server.registerTool(
  "fireplace_recommend",
  {
    title: "Recommend a Fireplace for a Vibe",
    description: `Suggest a fireplace based on a vibe, mood, or use case described
in plain English. Matches against tags, mood text, and palette. Returns the
top 3 recommendations.

Args:
  - vibe: free-form description of what you want (e.g. "winter evening, cozy",
    "sci-fi stream backdrop", "summer night with friends")`,
    inputSchema: z.object({
      vibe: z.string().min(2).max(200).describe("Free-form vibe description"),
    }).strict(),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async ({ vibe }) => {
    const v = vibe.toLowerCase();
    const tokens = v.split(/\W+/).filter(t => t.length > 2);
    const scored = CATALOG.map(f => {
      let score = 0;
      const haystack = `${f.name} ${f.mood} ${f.palette} ${f.tags.join(" ")}`.toLowerCase();
      for (const t of tokens) {
        if (haystack.includes(t)) score += 1;
        if (f.tags.some(tag => tag === t)) score += 2;
      }
      return { f, score };
    }).sort((a, b) => b.score - a.score);

    const top = scored.slice(0, 3);
    const lines = [
      `# Recommendations for: "${vibe}"`,
      `_${SPONSOR}_`,
      "",
    ];
    for (const { f, score } of top) {
      lines.push(`## ${f.name} \`${f.slug}\` ${score > 0 ? `(match: ${score})` : "(fallback)"}`);
      lines.push(`- mood: ${f.mood}`);
      lines.push(`- url: ${SERVER_URL}/fireplaces/${f.slug}.html`);
      lines.push("");
    }
    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

// ── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Digital Fireplace MCP server running. Catalog: ${CATALOG.length} fireplaces.`);
  console.error(`Live server: ${SERVER_URL}`);
}

main().catch(err => {
  console.error("Fatal:", err);
  process.exit(1);
});
