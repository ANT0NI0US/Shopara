export const hasUpdateData = (body: object, hasFiles = false): boolean =>
  hasFiles || Object.values(body).some((value) => value !== undefined);
