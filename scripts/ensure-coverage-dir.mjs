import { mkdir } from "node:fs/promises";

await mkdir(new URL("../coverage/.tmp", import.meta.url), {
  recursive: true
});
