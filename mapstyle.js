// Which map to draw: Mapbox when the player has added a working access token, otherwise the free OpenFreeMap one.
const MapStyle = {
  FREE: 'https://tiles.openfreemap.org/styles/bright',
  STYLES: { 'streets-v12': 'Streets', 'outdoors-v12': 'Outdoors', 'satellite-streets-v12': 'Satellite', 'dark-v11': 'Dark' },
  tile: (token, id, z = '{z}', x = '{x}', y = '{y}', hi = '@2x') =>
    `https://api.mapbox.com/styles/v1/mapbox/${id}/tiles/512/${z}/${x}/${y}${hi}?access_token=${encodeURIComponent(token)}`,
  // true when Mapbox accepts the token
  async works(token, id = 'streets-v12') {
    if (!/^pk\.[\w-]+\.[\w-]+$/.test(token ?? '')) return false;
    try { return (await fetch(MapStyle.tile(token, id, 0, 0, 0, ''))).ok; } catch { return false; }
  },
  mapbox: (token, id) => ({
    version: 8,
    sources: { mapbox: { type: 'raster', tiles: [MapStyle.tile(token, id)], tileSize: 512, maxzoom: 22,
      attribution: '© <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener">Mapbox</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> <a href="https://www.mapbox.com/map-feedback/" target="_blank" rel="noopener"><b>Improve this map</b></a>' } },
    layers: [{ id: 'mapbox', type: 'raster', source: 'mapbox' }]
  })
};
