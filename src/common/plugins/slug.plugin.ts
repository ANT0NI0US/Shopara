import { Schema } from "mongoose";
import { generateSlug } from "../utils/slug.js";

export function slugPlugin(schema: Schema) {
  schema.pre(
    ["updateOne", "updateMany", "findOneAndUpdate"],
    async function () {
      const rawUpdate = this.getUpdate();

      if (Array.isArray(rawUpdate)) {
        this.setUpdate(
          rawUpdate.map((stage) =>
            "$set" in stage && typeof stage.$set?.name === "string"
              ? {
                  ...stage,
                  $set: {
                    ...stage.$set,
                    slug: generateSlug(stage.$set.name),
                  },
                }
              : stage,
          ),
        );
        return;
      }

      const update = (rawUpdate ?? {}) as Record<string, any>;

      if (update.name) {
        this.setUpdate({ ...update, slug: generateSlug(update.name) });
      }
    },
  );

  // "validate" (not "save"): Mongoose validates before pre("save") hooks run,
  // so the required slug must be set here; this also covers insertMany
  schema.pre("validate", async function () {
    if (this.isModified("name")) {
      this.set("slug", generateSlug(this.get("name") as string));
    }
  });
}
