function webAsset(path) {
  const [encoded, mime] = assets[path === '/' ? '/index.html' : path];
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const headers = {
    'Content-Type':mime,
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':path.startsWith('/assets/')?'private,max-age=31536000,immutable':'private,no-cache',
  };
  if (mime.startsWith('text/html')) headers['Content-Security-Policy'] =
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'";
  return new Response(body,{headers});
}
