// S-RX-02 page tools on the phone: Rotate and Crop with expo-image-manipulator. An edit writes a new JPEG in the
// app's cache and leaves the picked file as it was; `originalUri` keeps the way back for Reset. Nothing here logs a
// path, a size or a pixel (rule 8). The server still checks every upload again (rule 7).
import type { CapturedPage } from './captureModel';

export interface CropBox {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export interface PageEditors {
  rotate: (page: CapturedPage) => Promise<CapturedPage>;
  crop: (page: CapturedPage, box: CropBox) => Promise<CapturedPage>;
  /** Back to the page as picked. */
  reset: (page: CapturedPage) => Promise<CapturedPage>;
}

// The Expo pieces load when a tool is used, not when the screen opens (and not in tests).
async function readBytes(uri: string): Promise<Uint8Array> {
  const response = await fetch(uri);
  return new Uint8Array(await response.arrayBuffer());
}

async function render(uri: string, steps: (ctx: import('expo-image-manipulator').ImageManipulatorContext) => void) {
  const ImageManipulator = await import('expo-image-manipulator');
  const ctx = ImageManipulator.ImageManipulator.manipulate(uri);
  steps(ctx);
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.9 });
  const bytes = await readBytes(saved.uri);
  return { uri: saved.uri, width: saved.width, height: saved.height, sizeBytes: bytes.byteLength };
}

/** The previous edit's file is ours to delete; the picked file is not. */
async function dropEdit(page: CapturedPage) {
  try {
    const { File } = await import('expo-file-system');
    if (page.originalUri && page.uri !== page.originalUri && page.uri.startsWith('file://')) new File(page.uri).delete();
  } catch {
    // Already gone.
  }
}

export const devicePageEditors: PageEditors = {
  async rotate(page) {
    const out = await render(page.uri, (ctx) => ctx.rotate(90));
    return { ...page, ...out, mimeType: 'image/jpeg', originalUri: page.originalUri ?? page.uri, originalWidth: page.originalWidth ?? page.width, originalHeight: page.originalHeight ?? page.height };
  },
  async crop(page, box) {
    const out = await render(page.uri, (ctx) => ctx.crop(box));
    return { ...page, ...out, mimeType: 'image/jpeg', originalUri: page.originalUri ?? page.uri, originalWidth: page.originalWidth ?? page.width, originalHeight: page.originalHeight ?? page.height };
  },
  async reset(page) {
    if (!page.originalUri) return page;
    const bytes = await readBytes(page.originalUri);
    await dropEdit(page);
    return { ...page, uri: page.originalUri, sizeBytes: bytes.byteLength, width: page.originalWidth, height: page.originalHeight, originalUri: undefined, originalWidth: undefined, originalHeight: undefined };
  },
};
