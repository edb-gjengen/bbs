/** The longest side, in pixels. A picture that is too big at the first is tried at the next. */
const SIDES = [800, 600, 400];
/** Keeps what is sent under 1 MB, which is as much as nginx accepts unless told otherwise. */
const MAX_LENGTH = 900_000;

/**
 * A picture as a data URL, small enough for how it's shown: straight from a phone it's many megabytes, which
 * everyone who opens the kasse would have to load. Throws if the browser can't open it.
 */
export const shrinkImage = async (file: Blob): Promise<string> => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!longest || !context) throw new Error("The picture has no size");
    for (const side of SIDES) {
      const scale = Math.min(1, side / longest);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      // PNG where the browser can't make WebP. Both keep what is transparent
      const shrunk = canvas.toDataURL("image/webp", 0.85);
      if (shrunk.length <= MAX_LENGTH) return shrunk;
    }
    throw new Error("The picture is too big");
  } finally {
    URL.revokeObjectURL(url);
  }
};
