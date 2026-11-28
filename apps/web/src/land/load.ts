import landUrl from '../../../../.data/generated/globe-land.bin?url';
import { decodeLand, type LandData } from './format';

let pending: Promise<LandData> | undefined;
export function loadLand() {
  // One versioned CPU buffer cache per page. Fetch failure is retryable; no WebGL objects persist here.
  return pending ??= fetch(landUrl).then(async response => {
    if (!response.ok) throw new Error('Land asset unavailable');
    return decodeLand(await response.arrayBuffer());
  }).catch(error => { pending = undefined; throw error; });
}
