// Only a reviewed repository change can activate new titles. Fail the build on an invalid file.
import { publicToolPaths } from "./tool-links.mjs";

const pathPattern = /^\/(?:blog|services|locations\/(?:surrey|south-west-london))\/[a-z0-9-]{1,145}$/;
function plain(text, min, max) {
  return (
    typeof text === "string" &&
    text.trim() === text &&
    text.length >= min &&
    text.length <= max &&
    !/[<>\p{Cc}\p{Cf}]|https?:\/\//iu.test(text)
  );
}

export function metadataIndex(entries) {
  if (!Array.isArray(entries)) throw Error("Expected an array in seo-approved.json");
  const index = new Map();
  for (const row of entries) {
    if (
      !row ||
      typeof row.path !== "string" ||
      (!pathPattern.test(row.path) && !publicToolPaths.includes(row.path)) ||
      !plain(row.title, 12, 60) ||
      !plain(row.description, 40, 158) ||
      Object.keys(row).length !== 3 ||
      index.has(row.path)
    ) {
      throw Error("Invalid or duplicate page metadata in seo-approved.json");
    }
    index.set(row.path, row);
  }
  return index;
}
