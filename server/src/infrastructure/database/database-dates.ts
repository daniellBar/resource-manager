export const toNullableIsoString = (value: Date | null): string | null => {
  return value === null ? null : value.toISOString();
};
