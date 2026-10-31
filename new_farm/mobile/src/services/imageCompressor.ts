import * as ImageManipulator from 'expo-image-manipulator';

/**
 * Optimizes photos taken on farm devices.
 * Downscales camera images to 1080p and compresses to JPEG 70%.
 * Prevents memory exhaustion on 1GB - 2GB RAM Android Go devices.
 */
export async function compressEvidencePhoto(uri: string): Promise<string> {
  try {
    const manipResult = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1080 } }], // Keep max width 1080px (enough for crisp evidence)
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    return manipResult.uri;
  } catch (error) {
    console.warn('[IMAGE COMPRESSOR] Compression failed, falling back to original photo:', error);
    return uri;
  }
}
