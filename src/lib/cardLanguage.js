export const CARD_LANGUAGE_OPTIONS = [
  { value: "zh", label: "Chinese (unspecified)" },
  { value: "nl", label: "Dutch" },
  { value: "en", label: "English" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "id", label: "Indonesian" },
  { value: "it", label: "Italian" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "pt", label: "Portuguese" },
  { value: "zh-hans", label: "Simplified Chinese" },
  { value: "es", label: "Spanish" },
  { value: "th", label: "Thai" },
  { value: "und", label: "Unknown" },
];

export function normalizeCardLanguages(values) {
  if (!Array.isArray(values)) return [];
  return CARD_LANGUAGE_OPTIONS.filter(({ value }) => values.includes(value)).map(({ value }) => value);
}
