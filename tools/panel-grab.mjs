// Cuts a top-level definition out of a source text: from its first line to the closing brace at column 0.
// Shared by tools/hash-templates.mjs and dev/unit/vorlagen_fingerabdruck.mjs. Throws if the definition is missing.
export function grab(src, re) {
  const start = src.search(re);
  if (start < 0) throw new Error("grab: not found: " + re);
  const brace = src.indexOf("\n}", start), semi = src.indexOf("\n};", start);
  return src.slice(start, semi >= 0 && semi <= brace ? semi + 3 : brace + 2);
}
