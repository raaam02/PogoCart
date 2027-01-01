#!/usr/bin/env node
// Creates a new PogoCart store. No dependencies, so `npm create pogocart` starts at once.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";

const REPO = "raaam02/PogoCart";
const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
const template = option("--template"); // a local copy of the repository, for contributors
const ref = option("--ref") ?? "main";

const fail = (message) => {
  console.error(`\n${message}`);
  process.exit(1);
};
const run = (command, options = {}) => spawnSync(command, { stdio: "inherit", shell: true, ...options }).status === 0;

if (Number(process.versions.node.split(".")[0]) < 22) fail(`PogoCart needs Node.js 22 or newer. You have ${process.versions.node}. Get it from https://nodejs.org`);

let name = args.find((arg) => !arg.startsWith("-"));
if (!name && process.stdin.isTTY) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  name = (await prompt.question("Folder for your new store (my-store): ")).trim();
  prompt.close();
}
const target = resolve(name || "my-store");
if (existsSync(target) && readdirSync(target).length > 0) fail(`${target} already has files in it. Choose another folder.`);

const SKIP = new Set(["node_modules", ".git", ".next", ".turbo", ".data", ".env"]);
mkdirSync(target, { recursive: true });
if (template) {
  cpSync(resolve(template), target, { recursive: true, filter: (path) => !SKIP.has(basename(path)) && !path.endsWith(".local.md") });
} else {
  console.log("\nDownloading PogoCart…");
  const response = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${ref}`).catch((error) => fail(`Could not reach GitHub: ${error.message}`));
  if (!response.ok) fail(`GitHub answered ${response.status} for ${REPO} (${ref}).`);
  const temp = mkdtempSync(join(tmpdir(), "pogocart-"));
  writeFileSync(join(temp, "store.tgz"), Buffer.from(await response.arrayBuffer()));
  // tar ships with Windows 10+, macOS and Linux. Relative paths avoid its "C:" host syntax.
  if (spawnSync("tar", ["-xzf", "store.tgz"], { cwd: temp, stdio: "inherit" }).status !== 0) fail("Could not unpack the download.");
  const [folder] = readdirSync(temp).filter((entry) => entry !== "store.tgz");
  for (const entry of readdirSync(join(temp, folder))) {
    try {
      renameSync(join(temp, folder, entry), join(target, entry));
    } catch {
      cpSync(join(temp, folder, entry), join(target, entry), { recursive: true }); // temp folder on another drive
    }
  }
  rmSync(temp, { recursive: true, force: true });
}

console.log("\nInstalling packages. This takes a minute or two…");
if (!run("npm install --no-fund --no-audit", { cwd: target })) fail("npm install failed. Fix the problem above, then run it again in the new folder.");
if (process.stdin.isTTY) run("npm run setup", { cwd: target });
if (run("git --version", { stdio: "ignore" })) run("git init -q", { cwd: target });

console.log(`\nYour store is ready.\n\n  cd ${name || "my-store"}\n  npm run dev\n\nThen open http://localhost:3000`);
