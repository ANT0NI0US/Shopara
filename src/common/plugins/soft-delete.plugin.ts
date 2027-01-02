import { Schema } from "mongoose";

const notDeleted = { deletedAt: null };
const deleted = { deletedAt: { $ne: null } };

export function softDeletePlugin(schema: Schema) {
  schema.add({
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User" },
    restoredAt: { type: Date },
    restoredBy: { type: Schema.Types.ObjectId, ref: "User" },
  });

  schema.pre(["find", "findOne", "countDocuments"], async function () {
    const query = this.getFilter();

    if (query.paranoid != false) {
      this.setQuery({ ...query, ...notDeleted });
    }
  });

  schema.pre(
    ["updateOne", "updateMany", "findOneAndUpdate"],
    async function () {
      const query = this.getFilter();
      const rawUpdate = this.getUpdate();

      if (Array.isArray(rawUpdate)) {
        if (query.paranoid != false) {
          this.setQuery({ ...query, ...notDeleted });
        }
        return;
      }

      const update = (rawUpdate ?? {}) as Record<string, any>;

      if (update.deletedAt) {
        this.setQuery({ ...query, ...notDeleted });
        return;
      }

      if (update.restoredAt) {
        this.setQuery({ ...query, ...deleted });
        return;
      }

      if (query.paranoid != false) {
        this.setQuery({ ...query, ...notDeleted });
      }
    },
  );

  schema.pre(
    ["deleteOne", "deleteMany", "findOneAndDelete"],
    async function () {
      const query = this.getFilter();

      if (!query.force) {
        this.setQuery({ ...query, ...deleted });
      }
    },
  );
}
