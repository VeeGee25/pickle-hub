import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { LIMITS } from '@picklehub/shared';
import { uuidv4 } from '@/lib/uuid';
import type { DraftImage } from './draftStore';

export class ImageSelectionError extends Error {}

/**
 * Resize to at most 1600px on the long edge and re-encode as JPEG (q=0.8).
 * Converting everything to JPEG also normalises HEIC/PNG input and strips EXIF
 * metadata such as GPS coordinates.
 */
async function compress(asset: ImagePicker.ImagePickerAsset): Promise<DraftImage> {
  const max = LIMITS.imageMaxDimension;
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > max || asset.height > max) {
    context.resize(asset.width >= asset.height ? { width: max } : { height: max });
  }
  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });

  const size = new File(result.uri).size ?? 0;
  if (size > LIMITS.imageMaxBytes) {
    throw new ImageSelectionError('One photo is too large even after compression. Please choose a smaller photo.');
  }
  return { key: uuidv4(), uri: result.uri, width: result.width, height: result.height };
}

/** Short edge of listing thumbnails: sharp on a ~170pt card at 3x density. */
const THUMB_SHORT_EDGE = 480;

/** A small JPEG copy of a (local) listing photo, for cards and covers. Returns its file URI. */
export async function makeThumbnail(uri: string, width: number, height: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (width > THUMB_SHORT_EDGE && height > THUMB_SHORT_EDGE) {
    context.resize(width <= height ? { width: THUMB_SHORT_EDGE } : { height: THUMB_SHORT_EDGE });
  }
  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  return result.uri;
}

export async function pickPhotos(source: 'camera' | 'library', remaining: number): Promise<DraftImage[]> {
  if (remaining <= 0) throw new ImageSelectionError(`You can add up to ${LIMITS.imagesMax} photos.`);

  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new ImageSelectionError(
      source === 'camera'
        ? 'Camera access is off. You can turn it on in your device Settings.'
        : 'Photo access is off. You can turn it on in your device Settings.',
    );
  }

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({
          ...options,
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          orderedSelection: true,
        });
  if (result.canceled) return [];

  const assets = result.assets.slice(0, remaining);
  const out: DraftImage[] = [];
  for (const asset of assets) out.push(await compress(asset)); // sequential: keeps memory low on mid-range phones
  return out;
}
