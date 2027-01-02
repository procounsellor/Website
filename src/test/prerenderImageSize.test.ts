import { describe, expect, it } from "vitest";
import { imageSize } from "../../scripts/image-size.mjs";
import { addImageDimensions } from "../../scripts/prerender-html-perf.mjs";

function png(w: number, h: number) {
  const b = Buffer.alloc(24);
  b.writeUInt32BE(0x89504e47, 0);
  b.writeUInt32BE(0x0d0a1a0a, 4);
  b.writeUInt32BE(13, 8);
  b.write("IHDR", 12, "ascii");
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
}

function gif(w: number, h: number) {
  const b = Buffer.alloc(10);
  b.write("GIF89a", 0, "ascii");
  b.writeUInt16LE(w, 6);
  b.writeUInt16LE(h, 8);
  return b;
}

function webp(chunk: "VP8X" | "VP8L", w: number, h: number) {
  const b = Buffer.alloc(30);
  b.write("RIFF", 0, "ascii");
  b.write("WEBP", 8, "ascii");
  b.write(chunk, 12, "ascii");
  if (chunk === "VP8X") {
    b.writeUIntLE(w - 1, 24, 3);
    b.writeUIntLE(h - 1, 27, 3);
  } else {
    b[20] = 0x2f;
    b.writeUInt32LE(((w - 1) & 0x3fff) | (((h - 1) & 0x3fff) << 14), 21);
  }
  return b;
}

function jpeg(w: number, h: number) {
  // SOI, an APP0 segment to skip, then SOF0 with the size.
  const app0 = [0xff, 0xe0, 0x00, 0x10, ...new Array(14).fill(0)];
  const sof0 = [0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 0xff, w >> 8, w & 0xff, 0x03, ...new Array(9).fill(0)];
  return Buffer.from([0xff, 0xd8, ...app0, ...sof0]);
}

const svg = (attrs: string) => Buffer.from(`<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" ${attrs}><path d=""/></svg>`);

describe("imageSize", () => {
  it("reads the pixel size of PNG, GIF, WebP and JPEG headers", () => {
    expect(imageSize(png(300, 167), "png")).toEqual({ width: 300, height: 167 });
    expect(imageSize(gif(48, 32), "gif")).toEqual({ width: 48, height: 32 });
    expect(imageSize(webp("VP8X", 1200, 630), "webp")).toEqual({ width: 1200, height: 630 });
    expect(imageSize(webp("VP8L", 220, 208), "webp")).toEqual({ width: 220, height: 208 });
    expect(imageSize(jpeg(640, 480), "jpg")).toEqual({ width: 640, height: 480 });
  });

  it("reads an SVG's width/height, else its viewBox, and gives up on percentages without one", () => {
    expect(imageSize(svg('width="120" height="40"'), "svg")).toEqual({ width: 120, height: 40 });
    expect(imageSize(svg('width="24px" height="24px" viewBox="0 0 48 48"'), "svg")).toEqual({ width: 24, height: 24 });
    expect(imageSize(svg('width="100%" viewBox="0 0 600 200"'), "svg")).toEqual({ width: 600, height: 200 });
    expect(imageSize(svg('width="100%" height="100%"'), "svg")).toBeNull();
  });

  it("returns null for data it cannot read instead of throwing", () => {
    expect(imageSize(Buffer.from("not an image"), "png")).toBeNull();
    expect(imageSize(Buffer.alloc(0), "jpg")).toBeNull();
    expect(imageSize(Buffer.from([0xff, 0xd8, 0x00, 0x00]), "jpg")).toBeNull();
  });
});

describe("addImageDimensions", () => {
  const sizes: Record<string, { width: number; height: number }> = {
    "/logo.svg": { width: 120, height: 40 },
    "/Admissions.webp": { width: 64, height: 64 },
  };
  const sizeOf = (p: string) => sizes[p] ?? null;

  it("writes the real size on local images that have no size", () => {
    const { html, count } = addImageDimensions(
      `<img alt="procounsel_logo" src="/logo.svg"><img alt="" class="w-full rounded" src="/Admissions.webp?v=2"/>`,
      sizeOf,
    );
    expect(count).toBe(2);
    expect(html).toBe(
      `<img alt="procounsel_logo" src="/logo.svg" width="120" height="40"><img alt="" class="w-full rounded" src="/Admissions.webp?v=2" width="64" height="64"/>`,
    );
    // Running it again changes nothing.
    expect(addImageDimensions(html, sizeOf)).toEqual({ html, count: 0 });
  });

  it("leaves remote, unknown and already-sized images alone", () => {
    const html = [
      `<img src="https://storage.googleapis.com/x/photo.jpg">`,
      `<img src="//cdn.example/x.png">`,
      `<img src="/unknown.png">`,
      `<img src="/logo.svg" width="60">`,
      `<img src="/logo.svg" height="20">`,
      `<img alt="">`,
    ].join("");
    expect(addImageDimensions(html, sizeOf)).toEqual({ html, count: 0 });
  });

  it("skips images whose classes set only a height, which a width attribute would stretch", () => {
    for (const cls of ["h-10", "max-h-full", "md:h-[40px]", "h-8 max-w-full"]) {
      const tag = `<img class="${cls}" src="/logo.svg">`;
      expect(addImageDimensions(tag, sizeOf)).toEqual({ html: tag, count: 0 });
    }
    for (const cls of ["h-10 w-auto", "size-6", "w-full h-full object-cover", "rounded shadow"]) {
      expect(addImageDimensions(`<img class="${cls}" src="/logo.svg">`, sizeOf).count).toBe(1);
    }
  });
});
