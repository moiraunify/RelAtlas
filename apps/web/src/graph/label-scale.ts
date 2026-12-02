import { Vector3, type Camera, type Object3D, type PerspectiveCamera } from 'three';

// The existing canvas labels use 34px text on a 96px-high sprite texture.
export const labelSpriteHeight = (global: boolean) => global ? 6.45 : 5.1;
export const labelWorldFontSize = (global: boolean) => 34 / 96 * labelSpriteHeight(global);

export function projectedLabelFontSize(object: Object3D, camera: Camera, viewportHeight: number, worldFontSize: number) {
  const view = object.getWorldPosition(new Vector3()).applyMatrix4(camera.matrixWorldInverse);
  const depth = (camera as PerspectiveCamera).isPerspectiveCamera ? -view.z : 1;
  if (depth <= 0) return 0;
  return worldFontSize * viewportHeight * Math.abs(camera.projectionMatrix.elements[5]) / (2 * depth);
}
