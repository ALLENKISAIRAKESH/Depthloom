import { describe, expect, it } from "vitest";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_IMAGE_DIMENSION,
  validateImageDimensions,
  validateImageFile,
} from "../src/features/image/validateImage";

describe("validateImage", () => {
  it("accepts supported MIME types within size limits", () => {
    expect(validateImageFile({ name: "photo.png", size: 1024, type: "image/png" }).valid).toBe(true);
    expect(validateImageFile({ name: "photo.jpg", size: 2048, type: "image/jpeg" }).valid).toBe(true);
    expect(validateImageFile({ name: "photo.webp", size: 2048, type: "image/webp" }).valid).toBe(true);
    expect(validateImageFile({ name: "anim.gif", size: 2048, type: "image/gif" }).valid).toBe(true);
  });

  it("rejects mismatched MIME even when filename has .png extension", () => {
    const res = validateImageFile({ name: "script.png", size: 500, type: "text/plain" });
    expect(res.valid).toBe(false);
    expect(res.error).toContain("supported");
  });

  it("rejects empty files and oversized files", () => {
    expect(validateImageFile({ name: "empty.png", size: 0, type: "image/png" }).valid).toBe(false);
    expect(
      validateImageFile({
        name: "huge.png",
        size: MAX_FILE_SIZE_BYTES + 1,
        type: "image/png",
      }).valid,
    ).toBe(false);
  });

  it("validates decoded image dimensions and pixel count", () => {
    expect(validateImageDimensions(1920, 1080).valid).toBe(true);
    expect(validateImageDimensions(0, 100).valid).toBe(false);
    expect(validateImageDimensions(MAX_IMAGE_DIMENSION + 1, 100).valid).toBe(false);
    expect(validateImageDimensions(7000, 7000).valid).toBe(false); // 49 MP > 36 MP
  });
});
