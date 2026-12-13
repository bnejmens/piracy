import { inspectImage } from './media.mjs'
/**
 * Prépare une image pour le bucket public "avatars" sans dépendance externe.
 * Utilisé uniquement côté navigateur. Les URL existantes sont conservées.
 * Les GIF animés ne sont pas convertis (on évite d'en perdre l'animation).
 */
export async function optimizeAvatar(source, { maxDimension = 512, quality = 0.82, kind = 'avatars' } = {}) {
  const { file, animated, limit } = await inspectImage(source, kind)
  const extensions = {
    "image/gif": "gif",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  const objectUrl = URL.createObjectURL(file);
  let image;
  try {
    image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Impossible de lire l'image sélectionnée."));
      img.src = objectUrl;
    });

    const maxSide = Math.max(image.naturalWidth, image.naturalHeight);
    if (!maxSide) throw new Error("Dimensions de l'image invalides.");
    if (image.naturalWidth * image.naturalHeight > 40000000 || maxSide > 16384) {
      throw new Error('Dimensions trop grandes. Réduis ton image à 40 mégapixels maximum.')
    }
    if (animated) return { file, extension: extensions[file.type] }
    const ratio = Math.min(1, maxDimension / maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Optimisation d'image indisponible sur cet appareil.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    const encode = (type) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
    let blob = await encode("image/webp");

    // Certains navigateurs renvoient du PNG lorsqu'ils ne savent pas encoder le WebP.
    if (blob?.type !== "image/webp" && file.type === "image/jpeg") {
      blob = (await encode("image/jpeg")) || blob;
    }
    if (!blob) blob = await encode("image/png");

    const extension = blob && Object.hasOwn(extensions, blob.type) ? extensions[blob.type] : null;
    if (ratio === 1 && file.size <= limit && (!extension || file.size <= blob.size)) {
      return { file, extension: extensions[file.type] };
    }
    if (!extension || !blob.size || blob.size > limit) throw new Error('Image trop lourde après optimisation.')
    return { file: new File([blob], `avatar.${extension}`, { type: blob.type }), extension };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
