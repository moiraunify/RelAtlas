import { Box3, Camera, Mesh, OrthographicCamera, PerspectiveCamera, Raycaster, Sphere, Vector2, Vector3, type Object3D } from 'three';

export function pointerRay(camera: Camera, surface: HTMLElement, x: number, y: number) {
  const bounds = surface.getBoundingClientRect(), ray = new Raycaster();
  ray.setFromCamera(new Vector2((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2), camera);
  return ray;
}

// Both selection and native DragControls use this same forgiving hit region.
export function expandNodeHitArea(mesh: Mesh, radius: number, height: number) {
  mesh.raycast = (ray, hits) => {
    const center = mesh.getWorldPosition(new Vector3());
    const camera = ray.camera;
    let unitsPerPixel = 0;
    if (camera instanceof PerspectiveCamera) {
      const depth = -center.clone().applyMatrix4(camera.matrixWorldInverse).z;
      unitsPerPixel = 2 * depth * Math.tan(camera.fov * Math.PI / 360) / camera.zoom / height;
    } else if (camera instanceof OrthographicCamera) unitsPerPixel = (camera.top - camera.bottom) / camera.zoom / height;
    const scale = mesh.getWorldScale(new Vector3());
    const sphere = new Sphere(center, Math.max(radius * Math.max(scale.x, scale.y, scale.z), unitsPerPixel * 7));
    const point = ray.ray.intersectSphere(sphere, new Vector3());
    if (!point) return;
    const distance = ray.ray.origin.distanceTo(point);
    if (distance >= ray.near && distance <= ray.far) hits.push({ distance, point, object: mesh });
  };
}

export function hitTextBox(ray: Raycaster, object: Object3D) {
  const bounds = new Box3().setFromObject(object).expandByScalar(.12);
  return ray.ray.intersectBox(bounds, new Vector3());
}
