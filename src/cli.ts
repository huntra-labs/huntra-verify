#!/usr/bin/env node
import { main } from "./run.ts";

process.exitCode = await main(process.argv.slice(2), { out: (s) => console.log(s), err: (s) => console.error(s) });
