export const generateSlug = (value: string) => {
  return value.replaceAll(/\s{1,}/g, "-");
};
