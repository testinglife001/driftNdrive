export const isEmptyValue = (value) => {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
};

export const getMissingRequired = (data, requiredFields = []) =>
  requiredFields.filter((field) => isEmptyValue(data[field]));

export const appendIfPresent = (formData, key, value) => {
  if (isEmptyValue(value)) return;
  if (typeof value === "object" && !(value instanceof File) && !(value instanceof Blob)) {
    formData.append(key, JSON.stringify(value));
    return;
  }
  formData.append(key, value);
};

export const parseListInput = (input) => {
  if (isEmptyValue(input)) return { value: null, error: null };
  const trimmed = String(input).trim();
  if (!trimmed) return { value: null, error: null };
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      return { value: JSON.parse(trimmed), error: null };
    } catch (err) {
      return { value: null, error: "Invalid JSON list." };
    }
  }
  const list = trimmed
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return { value: list.length ? list : null, error: null };
};
