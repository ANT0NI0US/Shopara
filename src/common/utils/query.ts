import { DeleteStatusEnum } from "../enum/status.enum.js";

export const searchFilter = (search: string | undefined, fields: string[]) => {
  if (!search?.trim()) return {};

  const regex = new RegExp(
    search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "i",
  );

  return { $or: fields.map((field) => ({ [field]: regex })) };
};

export const adminStatusFilter = (status?: DeleteStatusEnum) => {
  switch (status) {
    case DeleteStatusEnum.ARCHIVE:
      return { paranoid: false, status: DeleteStatusEnum.ARCHIVE };

    case DeleteStatusEnum.ACTIVE:
      return { status: DeleteStatusEnum.ACTIVE };

    default:
      return { paranoid: false };
  }
};
