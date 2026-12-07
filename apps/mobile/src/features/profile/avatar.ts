import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { LIMITS } from '@picklehub/shared';

export class AvatarSelectionError extends Error {}

const AVATAR_SIZE = 512;

/**
 * Lets the user take or choose a square photo, then resizes it to 512 px and
 * re-encodes it as JPEG (which also strips EXIF data such as GPS location).
 * Returns null if the user cancels.
 */
export async function pickAvatar(source: 'camera' | 'library'): Promise<string | null> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new AvatarSelectionError(
      source === 'camera'
        ? 'Camera access is off. You can turn it on in your device Settings.'
        : 'Photo access is off. You can turn it on in your device Settings.',
    );
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
  };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  context.resize(asset.width >= asset.height ? { width: AVATAR_SIZE } : { height: AVATAR_SIZE });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  if ((new File(saved.uri).size ?? 0) > LIMITS.avatarMaxBytes) {
    throw new AvatarSelectionError('That photo is too large. Please choose another one.');
  }
  return saved.uri;
}
