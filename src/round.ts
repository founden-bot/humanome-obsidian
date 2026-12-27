/** The round on humanome.co that asks what notes name. */
import type { Found } from "./reader";

export const LEAST = 4;
const MOST = 150;
export interface Round { n: number; missed: false; url: string }
/** The round on the 3D body of what notes name, where they name enough of it. */
export function roundOf(found: Found[], campaign: string): Round | null {
  const codes = [...new Set(found.map((f) => f.code).filter(Boolean))].slice(0, MOST);
  return codes.length < LEAST ? null : { n: codes.length, missed: false, url: `https://humanome.co/?quiz=list&l=${codes.join("")}&utm_source=obsidian&utm_medium=plugin&utm_campaign=${campaign}` };
}
export const countOf = (found: Found[]) => new Set(found.map((f) => f.code).filter(Boolean)).size;
