#!/usr/bin/env node
import { run } from "../dist/cli.js";

run().catch(() => {
  process.exit(1);
});
