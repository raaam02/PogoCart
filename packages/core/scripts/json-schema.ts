// Writes the schema that gives store.config.json autocompletion and validation in editors.
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { configSchema } from "../src/config";

writeFileSync(new URL("../store.schema.json", import.meta.url), `${JSON.stringify(z.toJSONSchema(configSchema, { io: "input" }), null, 2)}\n`);
