import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import { MeshPhongMaterial, Quaternion, Vector3, type Group } from 'three';
import type { GeographicData, GeoMarker } from '@relatlas/contracts';
import { loadLand } from './land/load';
import { createLandObject, stopLandObject, updateLandObject } from './land/scene';
import type { LandData } from './land/format';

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

export function GlobeView({ data, selectedId, onSelect, width, height, fitKey, rotating }: {
  data: GeographicData; selectedId: string | null; onSelect: (id: string) => void; width: number; height: number; fitKey: number; rotating: boolean;
}) {
  const ref = useRef<GlobeMethods>(undefined);
  const landObject = useRef<Group>(undefined);
  const mounted = useRef(true);
  const [landReady, setLandReady] = useState(false);
  const createLand = useCallback((data: object) => (landObject.current = createLandObject(data, () => { if (mounted.current) setLandReady(true); })), []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stopLandObject(landObject.current); landObject.current = undefined; };
  }, []);
  const [land, setLand] = useState<LandData[]>(noLand);
  const [landError, setLandError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true, frame = 0; setLandError(false);
    void loadLand().then(asset => {
      // Even a cached buffer waits for the base globe to get its first paint opportunity.
      if (active) frame = requestAnimationFrame(() => {
        // The layer stamps scene references on its datum; keep those off the CPU cache.
        frame = requestAnimationFrame(() => { if (active) setLand([{ ...asset }]); });
      });
    }).catch(() => { if (active) setLandError(true); });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [attempt]);
  const material = useMemo(() => new MeshPhongMaterial({ color: '#172331', transparent: true, opacity: 0.5, shininess: 8, depthWrite: false }), []);
  const paths = useMemo(() => data.paths.map(path => ({ id: path.id, coordinates: surfacePath(path.source, path.target) })), [data]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    const timer = setTimeout(() => { ref.current?.pointOfView({ lat: 25, lng: 95, altitude: 2.15 }, 0); }, 100);
    return () => clearTimeout(timer);
  }, [fitKey]);
  useEffect(() => {
    const controls = ref.current?.controls();
    if (controls) { controls.autoRotate = rotating; controls.autoRotateSpeed = 0.3; }
  }, [rotating]);
  const labels = useMemo(() => data.markers.filter((m, i, all) => all.findIndex(p => p.placeId === m.placeId) === i), [data]);
  return <div className="globe-stage" style={{ width, height }}><Globe ref={ref} width={width} height={height} backgroundColor="#0a0e16" globeMaterial={material}
    showAtmosphere atmosphereColor="#607d9b" atmosphereAltitude={0.12} showGraticules
    customLayerData={land} customThreeObject={createLand} customThreeObjectUpdate={updateLandObject}
    pointsData={data.markers} pointLat="lat" pointLng="lng" pointAltitude={0.009} pointRadius={0.38}
    pointColor={marker => (marker as GeoMarker).entityId === selectedId ? '#ffffff' : '#b7d8e9'}
    pointLabel={marker => { const m = marker as GeoMarker; return `<div class="graph-tooltip">${`${m.title} · ${m.placeTitle}`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}</div>`; }}
    onPointClick={marker => onSelect((marker as GeoMarker).entityId)}
    labelsData={labels} labelLat="lat" labelLng="lng" labelText="placeTitle" labelSize={1.1} labelDotRadius={0} labelAltitude={0.012} labelColor={() => '#b6cbdc'} labelResolution={2}
    pathsData={paths} pathPoints="coordinates" pathPointLat="lat" pathPointLng="lng" pathPointAlt={0.006}
    pathColor={() => '#7a9db8'} pathStroke={0.55} pathTransitionDuration={0}
    animateIn={false}
  />{!landReady && <div className="globe-layer-status" role="status">{landError ? <button onClick={() => setAttempt(n => n + 1)}>地理轮廓暂不可用，点击重试</button> : '正在补全地理轮廓…'}</div>}</div>;
}
