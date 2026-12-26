import { build, OUTPUT } from "./site";

await build(process.argv.includes("--spec-only"));
console.log("Generated Eventbrite documentation in", OUTPUT);
