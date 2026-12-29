export const generateSlug = (value: string) => {
  return value.trim().replaceAll(/\s{1,}/g, "-");
};
