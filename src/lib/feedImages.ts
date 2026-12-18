/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Parse a feed's image_url field into an array of image URLs.
 * Supports both a single plain URL string and a JSON-encoded string[] for carousel posts.
 */
export function parseFeedImages(imageUrl: string | null | undefined): string[] {
  if (!imageUrl) return [];
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
      }
    } catch {
      // Fallback to treating as single URL
    }
  }
  return [trimmed];
}

/**
 * Serialize one or more image URLs into the database image_url column.
 */
export function serializeFeedImages(urls: string[]): string {
  if (urls.length === 1) return urls[0];
  return JSON.stringify(urls);
}
