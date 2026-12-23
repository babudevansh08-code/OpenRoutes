// Crisp, high-contrast, color-blind-friendly Atlas vehicle route palette
export const ATLAS_ROUTE_PALETTE = [
  '#0F766E', // Deep Emerald-Teal
  '#EA580C', // Terracotta-Orange
  '#6D28D9', // Royal Iris-Violet
  '#0284C7', // Crisp Cerulean
  '#BE123C', // Deep Crimson-Rose
  '#CA8A04', // Rich Ochre-Gold
  '#059669', // Botanical Emerald
  '#4F46E5', // Atlas Indigo
];

export function getAtlasRouteColor(index = 0) {
  return ATLAS_ROUTE_PALETTE[Math.abs(index) % ATLAS_ROUTE_PALETTE.length];
}

export function buildVehicleColorMap(routes = []) {
  const map = {};
  routes.forEach((r, idx) => {
    map[r.vehicle_id] = getAtlasRouteColor(idx);
  });
  return map;
}
