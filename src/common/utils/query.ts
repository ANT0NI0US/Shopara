export const searchFilter = (search: string | undefined, fields: string[]) => {
  if (!search?.trim()) return {};

  const regex = new RegExp(
    search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "i",
  );

  return { $or: fields.map((field) => ({ [field]: regex })) };
};

export const adminDeletedFilter = (deleted?: boolean) => {
  if (deleted === true) return { paranoid: false, deletedAt: { $ne: null } };
  if (deleted === false) return { deletedAt: null };

  return { paranoid: false };
};
