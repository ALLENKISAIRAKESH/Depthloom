import { describe, expect, it } from "vitest";
import {
  buildVideoExportFilename,
  selectSupportedVideoMimeType,
} from "../src/features/renderer/exportVideo";

describe("exportVideo helpers", () => {
  it("builds safe .webm filenames from source names", () => {
    expect(buildVideoExportFilename("sunset portrait.png")).toBe("sunset-portrait-artwork.webm");
    expect(buildVideoExportFilename("")).toBe("depthloom-artwork.webm");
  });

  it("handles environments without MediaRecorder gracefully", () => {
    expect(selectSupportedVideoMimeType()).toBeNull();
  });
});
