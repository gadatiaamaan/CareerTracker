/**
 * Splits a salary range into the form's minimum and maximum boxes. Accepts a hyphen, en or em dash, or "to"
 * ("$150,000 – $172,000 + equity" → ["$150,000", "$172,000 + equity"]). A single value goes in the minimum.
 */
export function splitSalaryRange(range: string | null | undefined): [string, string] {
  const value = range?.trim() ?? '';
  const match = value.match(/^(.+?)\s*(?:-|–|—|\bto\b)\s*(.+)$/i);
  if (!match || !match[1].trim()) return [value, ''];
  return [match[1].trim(), match[2].trim()];
}
