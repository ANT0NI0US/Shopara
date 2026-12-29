import { Schema } from "mongoose";
import { DeleteStatusEnum } from "../enum/status.enum.js";

export function softDeletePlugin(schema: Schema) {
  schema.pre(["find", "findOne", "countDocuments"], async function () {
    const query = this.getFilter();

    if (query.paranoid != false) {
      this.setQuery({
        ...query,
        status: { $ne: DeleteStatusEnum.ARCHIVE },
      });
    }
  });

  schema.pre(
    ["updateOne", "updateMany", "findOneAndUpdate"],
    async function () {
      const query = this.getFilter();
      const rawUpdate = this.getUpdate();

      if (Array.isArray(rawUpdate)) {
        if (query.paranoid != false) {
          this.setQuery({
            ...query,
            status: { $ne: DeleteStatusEnum.ARCHIVE },
          });
        }
        return;
      }

      const update = (rawUpdate ?? {}) as Record<string, any>;

      if (update.status == DeleteStatusEnum.ACTIVE) {
        this.setQuery({
          ...query,
          status: { $eq: DeleteStatusEnum.ARCHIVE },
        });
      } else if (update.status == DeleteStatusEnum.ARCHIVE) {
        this.setQuery({
          ...query,
          status: { $eq: DeleteStatusEnum.ACTIVE },
        });
      }

      const hasStatus = update.status !== undefined;

      if (!hasStatus && query.paranoid != false) {
        this.setQuery({
          ...query,
          status: { $ne: DeleteStatusEnum.ARCHIVE },
        });
      }
    },
  );

  schema.pre(
    ["deleteOne", "deleteMany", "findOneAndDelete"],
    async function () {
      const query = this.getFilter();

      if (!query.force) {
        this.setQuery({
          ...query,
          status: { $eq: DeleteStatusEnum.ARCHIVE },
        });
      }
    },
  );
}
