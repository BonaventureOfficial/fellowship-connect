import { describe, expect, it } from "bun:test";
import { canPublishArticle, validateArticle } from "./article-content";

describe("Gazzeta publication", () => {
  it("preserves publication for verified accounts only", () => {
    expect(canPublishArticle("Vérifié")).toBe(true);
    expect(canPublishArticle("Non Vérifié")).toBe(false);
    expect(canPublishArticle(null)).toBe(false);
  });
  it("requires a title and a body for text articles", () => {
    expect(() => validateArticle({ title: "Actualités", bodyText: "Compte rendu", kind: "text", hasImage: false })).not.toThrow();
    expect(() => validateArticle({ title: " ", bodyText: "Compte rendu", kind: "text", hasImage: false })).toThrow();
    expect(() => validateArticle({ title: "Actualités", bodyText: " ", kind: "text", hasImage: false })).toThrow();
  });
  it("requires an image for photo publication", () => {
    expect(() => validateArticle({ title: "Reportage", bodyText: "Compte rendu", kind: "photo", hasImage: false })).toThrow();
    expect(() => validateArticle({ title: "Reportage", bodyText: "Compte rendu", kind: "photo", hasImage: true })).not.toThrow();
  });
});