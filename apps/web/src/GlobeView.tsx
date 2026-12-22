import { tr } from './language';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import { Mesh, MeshPhongMaterial, Quaternion, Vector3, type Group } from 'three';
import type { GeographicData, GeoMarker } from '@relatlas/contracts';
import { loadLand } from './land/load';
import { createLandObject, stopLandObject, updateLandObject, recolorLandObject } from './land/scene';
import type { LandData } from './land/format';
import { releaseDetachedRenderer } from './graphics/resources';
import type { ScenePalette } from './themes';
import { hitTextBox, pointerRay } from './graphics/picking';
import { useReleaseSelection } from './graphics/useReleaseSelection';
import { titleHtml } from './MathTitle';

const nativeClickHandledOnRelease = () => {};

const noLand: LandData[] = [];
function surfacePath(start: GeoMarker, end: GeoMarker) {
  const vector = (lat: number, lng: number) => new Vector3(Math.cos(lat * Math.PI / 180) * Math.cos(lng * Math.PI / 180), Math.sin(lat * Math.PI / 180), Math.cos(lat * Math.PI / 180) * Math.sin(lng * Math.PI / 180));
  const a = vector(start.lat, start.lng), b = vector(end.lat, end.lng);
  const rotation = new Quaternion().setFromUnitVectors(a, b);
  return Array.from({ length: 65 }, (_, i) => {
    const point = a.clone().applyQuaternion(new Quaternion().slerp(rotation, i / 64));
    return { lat: Math.asin(Math.max(-1, Math.min(1, point.y))) * 180 / Math.PI, lng: Math.atan2(point.z, point.x) * 180 / Math.PI };
  });
}

export function GlobeView({ data, selectedId, onSelect, width, height, fitKey, rotating, active = true, palette }: {
  data: GeographicData; selectedId: string | null; onSelect: (id: string) => void; width: number; height: number; fitKey: number; rotating: boolean; active?: boolean; palette: ScenePalette;
}) {
  const ref = useRef<GlobeMethods>(undefined);
  const landObject = useRef<Group>(undefined);
  const mounted = useRef(true);
  const paletteRef = useRef(palette);
  const selection = useReleaseSelection(onSelect, active);
  useEffect(() => {
    const renderer = ref.current?.renderer();
    return () => { if (renderer) releaseDetachedRenderer(renderer); };
  }, []);
  const [landReady, setLandReady] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [presented, setPresented] = useState(false);
  const onGlobeReady = useCallback(() => {
    ref.current?.pointOfView({ lat: 25, lng: 95, altitude: 2.15 }, 0);
    setGlobeReady(true);
  }, []);
  const createLand = useCallback((data: object) => (landObject.current = createLandObject(data, () => { if (mounted.current) setLandReady(true); }, paletteRef.current)), []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stopLandObject(landObject.current); landObject.current = undefined; };
  }, []);
  const [land, setLand] = useState<LandData[]>(noLand);
  const [landError, setLandError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true; setLandError(false);
    void loadLand().then(asset => {
      // The layer stamps scene references on its datum; keep those off the CPU cache.
      if (active) setLand([{ ...asset }]);
    }).catch(() => { if (active) setLandError(true); });
    return () => { active = false; };
  }, [attempt]);
  useEffect(() => {
    if (!landReady || !globeReady || presented || !ref.current) return;
    const scene = ref.current.scene(), previous = scene.onAfterRender;
    let frame = 0;
    // Only reveal after an actual render containing every coastline batch.
    scene.onAfterRender = (...args) => {
      previous.apply(scene, args);
      scene.onAfterRender = previous;
      frame = requestAnimationFrame(() => setPresented(true));
    };
    return () => { scene.onAfterRender = previous; cancelAnimationFrame(frame); };
  }, [landReady, globeReady, presented]);
  useEffect(() => {
    const update = () => {
      if (document.hidden || (!active && (presented || !landReady))) ref.current?.pauseAnimation();
      else ref.current?.resumeAnimation();
    };
    update(); document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [active, presented, globeReady, landReady]);
  const material = useMemo(() => new MeshPhongMaterial({ color: palette.globe, transparent: true, opacity: 0.5, shininess: 8, depthWrite: false }), []);
  useEffect(() => {
    paletteRef.current = palette;
    material.color.set(palette.globe);
    recolorLandObject(landObject.current, palette);
  }, [palette, material]);
  const paths = useMemo(() => data.paths.map(path => ({ id: path.id, coordinates: surfacePath(path.source, path.target) })), [data]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    if (globeReady) ref.current?.pointOfView({ lat: 25, lng: 95, altitude: 2.15 }, 0);
  }, [fitKey, globeReady]);
  useEffect(() => {
    const controls = ref.current?.controls();
    if (controls) { controls.autoRotate = rotating; controls.autoRotateSpeed = 0.3; }
  }, [rotating]);
  const labels = useMemo(() => data.markers.filter((m, i, all) => all.findIndex(p => p.placeId === m.placeId) === i), [data]);
  return <div className="globe-stage" aria-busy={!presented} style={{ width, height }} onPointerDownCapture={event => {
    const instance = ref.current;
    if (!presented || !instance) return;
    const camera = instance.camera(), bounds = event.currentTarget.getBoundingClientRect();
    const cameraPosition = camera.getWorldPosition(new Vector3());
    const position = (marker: GeoMarker, altitude: number) => { const p = instance.getCoords(marker.lat, marker.lng, altitude); return new Vector3(p.x, p.y, p.z); };
    const nearSide = (p: Vector3) => p.dot(cameraPosition.clone().sub(p)) > 0;
    const candidates = data.markers.map(marker => {
      const p = position(marker, .009), visible = nearSide(p), screen = p.clone().project(camera);
      return { marker, visible, distance: Math.hypot(bounds.left + (screen.x + 1) * bounds.width / 2 - event.clientX, bounds.top + (1 - screen.y) * bounds.height / 2 - event.clientY) };
    }).filter(item => item.visible && item.distance <= 8).sort((a, b) => a.distance - b.distance);
    let id = candidates[0]?.marker.entityId ?? null;
    if (!id) {
      const ray = pointerRay(camera, event.currentTarget, event.clientX, event.clientY);
      let nearest = Infinity;
      // Match public Three.js text geometry to the labels supplied by this view;
      // no private globe.gl object tags or cached hover targets are required.
      instance.scene().traverse(object => {
        if (!(object instanceof Mesh) || object.geometry.type !== 'TextGeometry') return;
        // The text mesh is offset from its geographic anchor by label layout.
        const center = (object.parent ?? object).getWorldPosition(new Vector3());
        if (!nearSide(center)) return;
        const label = labels.find(marker => position(marker, .012).distanceTo(center) < .5);
        if (!label) return;
        const point = hitTextBox(ray, object);
        if (point && point.distanceTo(cameraPosition) < nearest) { nearest = point.distanceTo(cameraPosition); id = label.entityId; }
      });
    }
    selection.begin(event, id);
  }}><div className="globe-render" style={{ visibility: presented ? 'visible' : 'hidden' }}><Globe ref={ref} width={width} height={height} backgroundColor={palette.background} globeMaterial={material} onGlobeReady={onGlobeReady}
    showAtmosphere atmosphereColor={palette.atmosphere} atmosphereAltitude={0.12} showGraticules
    customLayerData={land} customThreeObject={createLand} customThreeObjectUpdate={updateLandObject}
    pointsData={data.markers} pointLat="lat" pointLng="lng" pointAltitude={0.009} pointRadius={0.38}
    pointColor={marker => (marker as GeoMarker).entityId === selectedId ? palette.highlight : palette.marker}
    pointLabel={marker => { const m = marker as GeoMarker; return `<div class="graph-tooltip math-title">${titleHtml(`${m.title} · ${m.placeTitle}`)}</div>`; }}
    onPointClick={nativeClickHandledOnRelease} onLabelClick={nativeClickHandledOnRelease}
    labelsData={labels} labelLat="lat" labelLng="lng" labelText="placeTitle" labelSize={1.1} labelDotRadius={0} labelAltitude={0.012} labelColor={() => palette.geoLabel} labelResolution={2}
    pathsData={paths} pathPoints="coordinates" pathPointLat="lat" pathPointLng="lng" pathPointAlt={0.006}
    pathColor={() => palette.path} pathStroke={0.55} pathTransitionDuration={0}
    animateIn={false}
  /></div>{!presented && <div className="globe-layer-status" role="status">{landError ? <button onClick={() => setAttempt(n => n + 1)}>{tr('地理轮廓暂不可用，点击重试')}</button> : tr('正在准备完整世界视图…')}</div>}</div>;
}
