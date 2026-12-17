// `next dev` with NEXT_DIST_DIR rewrites next-env.d.ts to point at .next-e2e; put the normal reference back.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export default function teardown() {
  for (const app of ["userapp", "dashboard"]) {
    const file = resolve(__dirname, "..", app, "next-env.d.ts");
    const text = readFileSync(file, "utf8");
    if (text.includes(".next-e2e/")) writeFileSync(file, text.replaceAll(".next-e2e/", ".next/"));
  }
}
