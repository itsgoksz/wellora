/**
 * Lets the user choose an order screenshot from their photo library only (no camera, no file browser).
 * Native app: the system photo picker via @capacitor/camera. Web: a plain image file input.
 * Resolves to a File, or null if the user cancelled.
 */
import { Capacitor } from '@capacitor/core';

export async function pickOrderImage() {
  if (Capacitor.isNativePlatform()) {
    try {
      const { Camera, MediaTypeSelection } = await import('@capacitor/camera');
      const res = await Camera.chooseFromGallery({ mediaType: MediaTypeSelection.Photo, allowMultipleSelection: false });
      const first = res?.results?.[0];
      if (!first?.webPath) return null;
      const blob = await (await fetch(first.webPath)).blob();
      return new File([blob], 'order-screenshot', { type: blob.type || 'image/png' });
    } catch (e) {
      // the picker rejects when the user cancels
      return null;
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => resolve(input.files?.[0] || null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
