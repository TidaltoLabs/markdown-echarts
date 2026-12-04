#!/usr/bin/env node
import { runThemeCli } from "./cli.js";

process.exitCode = runThemeCli(process.argv.slice(2), {
  out: (line) => process.stdout.write(`${line}\n`),
  error: (line) => process.stderr.write(`${line}\n`)
});
