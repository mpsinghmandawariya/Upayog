import { describe, expect, it } from "vitest";
import { resolveAssetUrl } from "./cdn";

describe("CDN Asset URL Resolver", () => {
  it("preserves absolute HTTP/HTTPS, data URIs, and blob URLs", () => {
    expect(resolveAssetUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
    expect(resolveAssetUrl("http://localhost:5000/uploads/a.png")).toBe(
      "http://localhost:5000/uploads/a.png"
    );
    expect(resolveAssetUrl("data:image/png;base64,abc")).toBe("data:image/png;base64,abc");
    expect(resolveAssetUrl("blob:http://localhost:5173/123")).toBe(
      "blob:http://localhost:5173/123"
    );
  });

  it("handles empty inputs gracefully and resolves upload paths cleanly", () => {
    expect(resolveAssetUrl("")).toBe("");
    expect(resolveAssetUrl(null)).toBe("");
    const resolved = resolveAssetUrl("/uploads/biz1/PRODUCT/photo.webp");
    expect(resolved.endsWith("/uploads/biz1/PRODUCT/photo.webp")).toBe(true);
  });
});
