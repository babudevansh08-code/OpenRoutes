import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';

function bearingDegrees(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function haversineMeters(a, b) {
  const R = 6371008.8;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function buildPolylineSampler(coords) {
  if (!coords || coords.length < 2) return null;
  const cum = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineMeters(coords[i - 1], coords[i]);
    cum.push(total);
  }
  if (total <= 0) return null;
  return {
    total,
    cum,
    sample(t) {
      const target = Math.max(0, Math.min(1, t)) * total;
      let i = 1;
      while (i < cum.length - 1 && cum[i] < target) i++;
      const segStart = cum[i - 1];
      const segLen = Math.max(cum[i] - segStart, 1e-6);
      const frac = Math.max(0, Math.min(1, (target - segStart) / segLen));
      const p1 = coords[i - 1];
      const p2 = coords[i];
      return {
        lat: p1[0] + (p2[0] - p1[0]) * frac,
        lon: p1[1] + (p2[1] - p1[1]) * frac,
        angle: bearingDegrees(p1[0], p1[1], p2[0], p2[1]),
      };
    },
    nearestIndex(pt) {
      let bestIdx = 0;
      let bestD = Infinity;
      for (let i = 0; i < coords.length; i++) {
        const d = haversineMeters(coords[i], pt);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    },
  };
}

function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes || 0)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Lightweight 3D-rendered isometric delivery truck icon (SVG) oriented along travel heading.
 * Points "up" (North / 0 deg) so CSS rotate(bearing) aligns it cleanly with any road segment.
 */
function create3DTruckIcon(angle, color = '#0f766e', label = '') {
  const rot = Math.round(angle);
  return L.divIcon({
    className: 'routeopt-marker',
    html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;pointer-events:auto;">
      <div style="
        transform: rotate(${rot}deg);
        transform-origin: center center;
        filter: drop-shadow(0 5px 6px rgba(11,31,58,0.42));
        transition: transform 60ms linear;
      ">
        <svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- Ground contact shadow -->
          <ellipse cx="18" cy="24" rx="11" ry="18" fill="rgba(11,31,58,0.22)" />
          <!-- Rear wheels -->
          <rect x="4" y="29" width="4" height="8" rx="1.5" fill="#0f172a" />
          <rect x="26" y="29" width="4" height="8" rx="1.5" fill="#0f172a" />
          <!-- Front wheels -->
          <rect x="4.5" y="9" width="3.5" height="6.5" rx="1.3" fill="#0f172a" />
          <rect x="26" y="9" width="3.5" height="6.5" rx="1.3" fill="#0f172a" />
          <!-- 3D Cargo Box (bevelled depth) -->
          <rect x="6" y="15" width="22" height="24" rx="2.5" fill="${color}" stroke="#0b1f3a" stroke-width="1.2" />
          <!-- Roof top highlight panel -->
          <rect x="8.5" y="17" width="17" height="20" rx="1.5" fill="rgba(255,255,255,0.22)" />
          <!-- Side 3D ribs / shadow -->
          <rect x="23" y="15.5" width="4.5" height="23" rx="1" fill="rgba(0,0,0,0.22)" />
          <line x1="9" y1="22" x2="22" y2="22" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
          <line x1="9" y1="27" x2="22" y2="27" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
          <line x1="9" y1="32" x2="22" y2="32" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
          <!-- Rear door trim -->
          <rect x="8" y="37" width="18" height="2" rx="0.8" fill="#1e293b" />
          <!-- 3D Cab -->
          <path d="M8 15 L8 8.5 C8 5.8 10.2 4 13 4 L21 4 C23.8 4 26 5.8 26 8.5 L26 15 Z" fill="#f8fafc" stroke="#0b1f3a" stroke-width="1.2" />
          <!-- Cab side shading -->
          <path d="M21 4.2 C23.8 4.4 25.8 6 25.8 8.5 L25.8 14.8 L21.5 14.8 L21.5 4.2 Z" fill="rgba(15,23,42,0.14)" />
          <!-- Roof fairing -->
          <rect x="10.5" y="11" width="13" height="3.2" rx="1" fill="${color}" opacity="0.85" />
          <!-- Windshield -->
          <path d="M9.6 8.8 C9.8 6.8 11.4 5.9 17 5.9 C22.6 5.9 24.2 6.8 24.4 8.8 L23.5 10.8 L10.5 10.8 Z" fill="#0ea5e9" stroke="#0b1f3a" stroke-width="0.9" />
          <!-- Windshield reflection -->
          <path d="M11 8.4 L14.5 6.4 L16.2 6.4 L12.2 10 Z" fill="rgba(255,255,255,0.55)" />
          <!-- Side mirrors -->
          <rect x="5" y="8" width="2.8" height="1.8" rx="0.6" fill="#0b1f3a" />
          <rect x="26.2" y="8" width="2.8" height="1.8" rx="0.6" fill="#0b1f3a" />
          <!-- Headlights -->
          <rect x="9.5" y="3.5" width="4" height="1.6" rx="0.6" fill="#fef08a" />
          <rect x="20.5" y="3.5" width="4" height="1.6" rx="0.6" fill="#fef08a" />
        </svg>
      </div>
      ${
        label
          ? `<span style="position:absolute;bottom:-12px;left:50%;transform:translateX(-50%);background:#0b1f3a;color:#fff;font-size:9px;font-weight:800;padding:1px 4px;border-radius:4px;white-space:nowrap;border:1px solid #fff;">${label}</span>`
          : ''
      }
    </div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

function getRouteAlternatives(route) {
  if (!route) return [];
  if (Array.isArray(route.alternatives) && route.alternatives.length > 0) {
    return route.alternatives;
  }
  const coords =
    route.geometry && route.geometry.length >= 2 ? route.geometry : route.waypoints || [];
  return [
    {
      id: 'alt-1',
      label:
        route.geometry_source === 'osrm'
          ? 'Primary Road Route'
          : 'Primary Route (Fallback)',
      is_primary: true,
      color: route.color || '#0f766e',
      distance_km: route.distance_km,
      travel_time_minutes: route.travel_time_minutes || 0,
      travel_time_label:
        route.travel_time_label || formatDuration(route.travel_time_minutes || 0),
      service_time_minutes: route.service_time_minutes || 0,
      total_delivery_time_minutes: route.total_delivery_time_minutes || 0,
      total_delivery_time_label:
        route.total_delivery_time_label ||
        formatDuration(route.total_delivery_time_minutes || 0),
      geometry: coords,
      geometry_source: route.geometry_source || 'straight_line',
    },
  ];
}

export default function RouteMap({
  depots = [],
  customers = [],
  customerAllocations = [],
  routeResult = null,
  heightClass = 'h-[460px]',
  selectedVehicleId = '',
  onSelectVehicle = null,
  title = 'Interactive Multi-Depot Route Map',
  subtitle = 'All customer & depot locations shown live · Select a route to compare alternatives & animate 3D truck',
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const truckMarkerRef = useRef(null);
  const rafRef = useRef(null);

  const [hiddenVehicles, setHiddenVehicles] = useState({});
  const [internalSelectedId, setInternalSelectedId] = useState('');
  const [selectedAltByVehicle, setSelectedAltByVehicle] = useState({});
  const [isAnimating, setIsAnimating] = useState(false);
  const [animProgress, setAnimProgress] = useState(0);
  const [currentStopLabel, setCurrentStopLabel] = useState('');

  const routes = useMemo(() => routeResult?.routes || [], [routeResult]);
  const activeRoutes = useMemo(() => routes.filter((r) => (r.stops || []).length > 0), [routes]);

  const activeVehicleId = selectedVehicleId || internalSelectedId;
  const setActiveVehicleId = useCallback(
    (id) => {
      setInternalSelectedId(id);
      if (onSelectVehicle) onSelectVehicle(id);
    },
    [onSelectVehicle]
  );

  const selectedRoute = useMemo(
    () => activeRoutes.find((r) => r.vehicle_id === activeVehicleId) || null,
    [activeRoutes, activeVehicleId]
  );

  const selectedAlternatives = useMemo(
    () => getRouteAlternatives(selectedRoute),
    [selectedRoute]
  );

  const activeAltId = selectedRoute
    ? selectedAltByVehicle[selectedRoute.vehicle_id] || selectedAlternatives[0]?.id || 'alt-1'
    : 'alt-1';

  const selectedAlternative = useMemo(() => {
    if (!selectedRoute) return null;
    return (
      selectedAlternatives.find((a) => a.id === activeAltId) ||
      selectedAlternatives[0] ||
      null
    );
  }, [selectedRoute, selectedAlternatives, activeAltId]);

  const setVehicleAlternative = useCallback((vehicleId, altId) => {
    setSelectedAltByVehicle((prev) => ({ ...prev, [vehicleId]: altId }));
  }, []);

  // Build nearest-depot fallback lookup from analytics (available even BEFORE optimization)
  const nearestDepotLookup = useMemo(() => {
    const map = {};
    for (const a of customerAllocations || []) {
      map[a.customer_id] = a;
    }
    return map;
  }, [customerAllocations]);

  // Build optimized stop lookup: customer_id -> { vehicle_id, depot_id, depot_name, stop_order, color }
  const stopLookup = useMemo(() => {
    const map = {};
    for (const r of routes) {
      for (const s of r.stops || []) {
        map[s.customer_id] = {
          vehicle_id: r.vehicle_id,
          depot_id: r.depot_id,
          depot_name: r.depot_name,
          stop_order: s.stop_order,
          color: r.color || '#0f766e',
        };
      }
    }
    return map;
  }, [routes]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsAnimating(false);
    setAnimProgress(0);
    setCurrentStopLabel('');
    if (truckMarkerRef.current && mapRef.current) {
      mapRef.current.removeLayer(truckMarkerRef.current);
      truckMarkerRef.current = null;
    }
  }, []);

  const startAnimation = useCallback(
    (routeOverride = null, altOverride = null) => {
      const route = routeOverride || selectedRoute || activeRoutes[0];
      const map = mapRef.current;
      if (!route || !map) return;

      if (!activeVehicleId || activeVehicleId !== route.vehicle_id) {
        setActiveVehicleId(route.vehicle_id);
      }

      const alts = getRouteAlternatives(route);
      const chosenAltId =
        altOverride?.id ||
        selectedAltByVehicle[route.vehicle_id] ||
        alts[0]?.id ||
        'alt-1';
      const alt = altOverride || alts.find((a) => a.id === chosenAltId) || alts[0];
      const coords =
        alt?.geometry && alt.geometry.length >= 2
          ? alt.geometry
          : route.geometry && route.geometry.length >= 2
          ? route.geometry
          : route.waypoints || [];

      const sampler = buildPolylineSampler(coords);
      if (!sampler) return;

      stopAnimation();
      setHiddenVehicles((prev) => ({ ...prev, [route.vehicle_id]: false }));

      // Fit view smoothly to the selected route alternative
      if (coords.length >= 2) {
        map.fitBounds(L.latLngBounds(coords), { padding: [52, 52], maxZoom: 14 });
      }

      // Compute normalized progress thresholds for each stop along the actual road path
      const stopMilestones = (route.stops || []).map((s) => {
        const idx = sampler.nearestIndex([s.latitude, s.longitude]);
        return {
          progress: sampler.cum[idx] / sampler.total,
          label: `Stop #${s.stop_order}: ${s.customer_id} (${s.name})`,
        };
      });

      const truckColor = alt?.color || route.color || '#0f766e';
      const initial = sampler.sample(0);
      const marker = L.marker([initial.lat, initial.lon], {
        icon: create3DTruckIcon(initial.angle, truckColor, route.vehicle_id),
        zIndexOffset: 1000,
      }).addTo(map);
      marker.bindTooltip(
        `${route.vehicle_id} · ${alt?.label || 'Route'} (${route.depot_id})`,
        { direction: 'top', offset: [0, -24] }
      );
      truckMarkerRef.current = marker;

      setIsAnimating(true);
      setCurrentStopLabel(`Departing ${route.depot_id} (${route.depot_name})`);
      const durationMs = Math.min(20000, Math.max(7000, coords.length * 42));
      const startTime = performance.now();

      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const pos = sampler.sample(progress);
        if (truckMarkerRef.current) {
          truckMarkerRef.current.setLatLng([pos.lat, pos.lon]);
          truckMarkerRef.current.setIcon(
            create3DTruckIcon(pos.angle, truckColor, route.vehicle_id)
          );
        }
        setAnimProgress(Math.round(progress * 100));

        if (progress >= 1) {
          setCurrentStopLabel(`Completed · Returned to ${route.depot_id}`);
        } else {
          const nextStop = stopMilestones.find((m) => m.progress > progress + 0.01);
          setCurrentStopLabel(
            nextStop ? `En route → ${nextStop.label}` : `Returning → ${route.depot_id}`
          );
        }

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          setIsAnimating(false);
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [selectedRoute, activeRoutes, activeVehicleId, setActiveVehicleId, selectedAltByVehicle, stopAnimation]
  );

  // Reset hidden vehicles, alternative selection, and stop animation on new optimization run
  useEffect(() => {
    setHiddenVehicles({});
    setSelectedAltByVehicle({});
    stopAnimation();
  }, [routeResult?.run_id, stopAnimation]);

  // Reset animation whenever user switches selected vehicle or alternative route
  useEffect(() => {
    stopAnimation();
  }, [activeVehicleId, activeAltId, stopAnimation]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [12.9716, 77.5946],
      zoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      truckMarkerRef.current = null;
    };
  }, []);

  // Re-render markers and route polylines
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints = [];

    // 1. Draw vehicle routes (selected alternative highlighted, other alternatives dashed/clickable)
    for (const route of routes) {
      if (hiddenVehicles[route.vehicle_id]) continue;
      if (!route.stops || route.stops.length === 0) continue;

      const isSelected = selectedRoute && selectedRoute.vehicle_id === route.vehicle_id;
      const dimmed = selectedRoute && !isSelected;
      const alts = getRouteAlternatives(route);
      const chosenAltId =
        selectedAltByVehicle[route.vehicle_id] || alts[0]?.id || 'alt-1';

      // For the focused route, render unselected alternatives softly underneath so user can compare & click
      if (isSelected && alts.length > 1) {
        for (const alt of alts) {
          if (alt.id === chosenAltId) continue;
          const aCoords = alt.geometry || [];
          if (aCoords.length < 2) continue;
          const altLine = L.polyline(aCoords, {
            color: alt.color || '#6366f1',
            weight: 4,
            opacity: 0.55,
            dashArray: '9, 7',
          });
          altLine.bindTooltip(
            `${alt.label} · ${alt.distance_km.toFixed(1)} km · ${alt.travel_time_label} (Click to select)`,
            { sticky: true }
          );
          altLine.on('click', () => setVehicleAlternative(route.vehicle_id, alt.id));
          altLine.addTo(group);
        }
      }

      const activeAlt = alts.find((a) => a.id === chosenAltId) || alts[0];
      const color = activeAlt?.color || route.color || '#0f766e';
      const coords =
        activeAlt?.geometry && activeAlt.geometry.length >= 2
          ? activeAlt.geometry
          : route.geometry && route.geometry.length >= 2
          ? route.geometry
          : route.waypoints || [];

      if (coords.length >= 2) {
        const isRoad = (activeAlt?.geometry_source || route.geometry_source) === 'osrm';
        // Subtle outer glow for the selected route
        if (isSelected) {
          L.polyline(coords, {
            color: '#0b1f3a',
            weight: 9,
            opacity: 0.18,
            interactive: false,
          }).addTo(group);
        }

        const line = L.polyline(coords, {
          color,
          weight: isSelected ? 5.5 : 3.8,
          opacity: dimmed ? 0.22 : 0.9,
          dashArray: isRoad ? undefined : '7, 6',
        });
        line.bindPopup(
          `<div style="min-width:210px">
            <div style="font-weight:700;color:#0b1f3a;margin-bottom:4px">
              <span style="display:inline-block;width:10px;height:10px;border-radius:9999px;background:${color};margin-right:6px"></span>
              Vehicle ${route.vehicle_id} — ${activeAlt?.label || 'Primary Route'}
            </div>
            <div style="font-size:12px;color:#475569;line-height:1.55">
              <div><strong>Depot:</strong> ${route.depot_name} (${route.depot_id})</div>
              <div><strong>Priority:</strong> ${route.priority_category || 'Standard'}</div>
              <div><strong>Stops:</strong> ${route.stop_count} customers</div>
              <div><strong>Distance:</strong> ${(activeAlt?.distance_km ?? route.distance_km).toFixed(2)} km</div>
              <div><strong>Travel Time:</strong> ${activeAlt?.travel_time_label || route.travel_time_label || formatDuration(route.travel_time_minutes)}</div>
              <div><strong>Load:</strong> ${route.assigned_demand} / ${route.capacity} (${route.utilization_pct}%)</div>
              <div><strong>Est. Cost:</strong> ₹${route.estimated_cost.toFixed(2)}</div>
            </div>
          </div>`
        );
        line.on('click', () => setActiveVehicleId(route.vehicle_id));
        line.addTo(group);

        // Show stationary 3D truck parked at the depot for every visible active route (when not currently animating that route)
        if (!isAnimating || !isSelected) {
          const sampler = buildPolylineSampler(coords);
          if (sampler) {
            const startPos = sampler.sample(0);
            const parkedTruck = L.marker([startPos.lat, startPos.lon], {
              icon: create3DTruckIcon(startPos.angle, color, route.vehicle_id),
              zIndexOffset: isSelected ? 800 : 400,
              opacity: dimmed ? 0.35 : 0.95,
            }).addTo(group);
            parkedTruck.bindTooltip(
              `Truck ${route.vehicle_id} at ${route.depot_id} — Click route to animate`,
              { direction: 'top', offset: [0, -24] }
            );
            parkedTruck.on('click', () => setActiveVehicleId(route.vehicle_id));
          }
        }
      }
    }

    // 2. Always render EVERY customer marker (never hide them)
    for (const c of customers) {
      const lat = Number(c.latitude);
      const lon = Number(c.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

      const assigned = stopLookup[c.customer_id];
      const nearest = nearestDepotLookup[c.customer_id];
      const isSelected =
        selectedRoute && assigned && assigned.vehicle_id === selectedRoute.vehicle_id;
      const dimmed =
        (selectedRoute && !isSelected) ||
        (assigned && hiddenVehicles[assigned.vehicle_id]);

      const markerColor = assigned ? assigned.color : '#2563eb';
      const label = assigned ? assigned.stop_order : c.customer_id;
      const isOrderBadge = !!assigned;

      const icon = L.divIcon({
        className: 'routeopt-marker',
        html: `<div style="
          ${isOrderBadge ? 'width:26px;height:26px;border-radius:9999px;' : 'padding:0 6px;height:24px;min-width:26px;border-radius:9999px;'}
          background:${markerColor};color:#ffffff;
          border:${isSelected ? '3px solid #fbbf24' : '2.5px solid #ffffff'};
          opacity:${dimmed ? 0.45 : 1};
          box-shadow:${isSelected ? '0 0 0 4px rgba(251,191,36,0.35), 0 3px 8px rgba(11,31,58,0.35)' : '0 2px 6px rgba(11,31,58,0.28)'};
          display:flex;align-items:center;justify-content:center;
          font-size:${isOrderBadge ? '11px' : '10px'};font-weight:800;white-space:nowrap;
        ">${label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const depotLine = assigned
        ? `<div><strong>Assigned Depot:</strong> ${assigned.depot_name} (${assigned.depot_id})</div>
           <div><strong>Vehicle:</strong> ${assigned.vehicle_id} (Stop #${assigned.stop_order})</div>`
        : nearest?.assigned_depot_id
        ? `<div><strong>Nearest Depot:</strong> ${nearest.assigned_depot_name} (${nearest.assigned_depot_id}) · ${Number(nearest.distance_to_depot_km).toFixed(2)} km</div>`
        : `<div style="color:#64748b;font-style:italic">Not yet assigned to a depot</div>`;

      const marker = L.marker([lat, lon], { icon, zIndexOffset: isSelected ? 600 : 200 });
      marker.bindPopup(
        `<div style="min-width:200px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:${markerColor}">Customer ${c.customer_id}</div>
          <div style="font-weight:700;color:#0b1f3a;font-size:14px;margin:2px 0 6px">${c.name}</div>
          <div style="font-size:12px;color:#475569;line-height:1.55">
            <div><strong>Demand:</strong> ${c.demand} units</div>
            <div><strong>Coords:</strong> ${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
            ${depotLine}
          </div>
        </div>`
      );
      marker.addTo(group);
      boundsPoints.push([lat, lon]);
    }

    // 3. Depot markers (distinct rounded square warehouse badge)
    for (const d of depots) {
      const lat = Number(d.latitude);
      const lon = Number(d.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

      const icon = L.divIcon({
        className: 'routeopt-marker',
        html: `<div style="
          padding:0 7px;height:30px;min-width:34px;border-radius:8px;
          background:#0b1f3a;color:#ffffff;
          border:2.5px solid #f59e0b;
          box-shadow:0 3px 10px rgba(11,31,58,0.35);
          display:flex;align-items:center;justify-content:center;
          gap:3px;font-size:11px;font-weight:800;letter-spacing:0.02em;
        ">${d.depot_id}</div>`,
        iconSize: [38, 30],
        iconAnchor: [19, 15],
      });

      const marker = L.marker([lat, lon], { icon, zIndexOffset: 550 });
      marker.bindPopup(
        `<div style="min-width:190px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#d97706">Distribution Depot</div>
          <div style="font-weight:700;color:#0b1f3a;font-size:14px;margin:2px 0 6px">${d.name} (${d.depot_id})</div>
          <div style="font-size:12px;color:#475569;line-height:1.5">
            <div><strong>Coords:</strong> ${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
          </div>
        </div>`
      );
      marker.addTo(group);
      boundsPoints.push([lat, lon]);
    }

    if (selectedRoute && selectedAlternative && !isAnimating) {
      const rCoords =
        selectedAlternative.geometry && selectedAlternative.geometry.length >= 2
          ? selectedAlternative.geometry
          : selectedRoute.waypoints || [];
      if (rCoords.length >= 2) {
        map.fitBounds(L.latLngBounds(rCoords), { padding: [52, 52], maxZoom: 14 });
        return;
      }
    }

    if (boundsPoints.length > 0 && !isAnimating) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [
    depots,
    customers,
    routes,
    stopLookup,
    nearestDepotLookup,
    hiddenVehicles,
    selectedRoute,
    selectedAlternative,
    selectedAltByVehicle,
    setActiveVehicleId,
    setVehicleAlternative,
    isAnimating,
  ]);

  const toggleVehicle = (vid) => {
    setHiddenVehicles((prev) => ({ ...prev, [vid]: !prev[vid] }));
  };

  const distanceSource = routeResult?.distance_source;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-hidden">
      {/* Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-navy-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {distanceSource === 'osrm' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
              <span className="w-2 h-2 rounded-full bg-teal-500" />
              OSRM Road Distances
            </span>
          )}
          {distanceSource === 'haversine_fallback' && (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200"
              title={routeResult?.fallback_reason || 'Using straight-line Haversine distance fallback'}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Haversine Fallback
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            <span className="inline-block w-3 h-3 rounded-sm bg-navy-900 border border-amber-500" />
            Depot ({depots.length})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            <span className="inline-block w-3 h-3 rounded-full bg-blue-600" />
            Customer ({customers.length})
          </span>
        </div>
      </div>

      {/* 3D Truck Animation Controls */}
      {activeRoutes.length > 0 && (
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">Focus Route:</label>
              <select
                value={activeVehicleId}
                onChange={(e) => setActiveVehicleId(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                <option value="">All Routes</option>
                {activeRoutes.map((r) => (
                  <option key={r.vehicle_id} value={r.vehicle_id}>
                    {r.vehicle_id} · {r.depot_name} ({r.stop_count} stops · {r.priority_category || 'Standard'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => startAnimation(selectedRoute || activeRoutes[0], selectedAlternative)}
                disabled={isAnimating}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 transition-colors"
              >
                Play
              </button>
              <button
                type="button"
                onClick={() => startAnimation(selectedRoute || activeRoutes[0], selectedAlternative)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-navy-900 hover:bg-navy-800 transition-colors"
              >
                Replay
              </button>
              <button
                type="button"
                onClick={stopAnimation}
                disabled={!isAnimating && animProgress === 0}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-40 transition-colors"
              >
                Stop
              </button>
            </div>

            {selectedRoute && selectedAlternative && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 tabular-nums">
                <span className="px-2 py-0.5 rounded-full bg-navy-900 text-white font-bold">
                  Selected: {selectedRoute.vehicle_id} · {selectedAlternative.label}
                </span>
                <span>{selectedAlternative.distance_km.toFixed(1)} km</span>
                <span>{selectedAlternative.travel_time_label} drive</span>
                <span className="font-bold text-teal-700">₹{selectedRoute.estimated_cost.toFixed(0)}</span>
                {(isAnimating || animProgress > 0) && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-bold">
                    {animProgress}%
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Live current stop status while animating */}
          {currentStopLabel && (
            <div className="flex items-center justify-between gap-2 text-xs bg-indigo-50/80 border border-indigo-200/70 text-indigo-900 px-3 py-1.5 rounded-lg">
              <span className="font-semibold">🚚 {currentStopLabel}</span>
              <span className="text-[11px] font-bold tabular-nums">{animProgress}% complete</span>
            </div>
          )}

          {/* Interactive Alternative Route Selector */}
          {selectedRoute && selectedAlternatives.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[11px] font-semibold text-slate-500">
                {selectedAlternatives.length > 1
                  ? 'Select Road Alternative:'
                  : 'Available Road Path:'}
              </span>
              {selectedAlternatives.map((alt) => {
                const isActiveAlt = alt.id === selectedAlternative?.id;
                return (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => setVehicleAlternative(selectedRoute.vehicle_id, alt.id)}
                    className={`inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border transition-all ${
                      isActiveAlt
                        ? 'bg-white text-navy-900 border-navy-900 ring-2 ring-navy-900/15 font-bold shadow-xs'
                        : 'bg-slate-100/80 text-slate-600 border-slate-200 hover:bg-white font-medium'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: alt.color || selectedRoute.color }}
                    />
                    <span>{alt.label}</span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      ({alt.distance_km.toFixed(1)} km · {alt.travel_time_label})
                    </span>
                  </button>
                );
              })}
              {selectedAlternatives.length === 1 && (
                <span className="text-[11px] italic text-slate-400">
                  No additional road alternative returned by OSRM for this sequence.
                </span>
              )}
            </div>
          )}

          {/* Delivery Sequence Indicator for Selected Route */}
          {selectedRoute && selectedRoute.customer_sequence?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="font-semibold text-slate-500 mr-1">Sequence:</span>
              <span className="px-1.5 py-0.5 rounded bg-navy-900 text-white font-bold">
                {selectedRoute.depot_id}
              </span>
              {selectedRoute.customer_sequence.map((cid) => (
                <React.Fragment key={cid}>
                  <span className="text-slate-400">→</span>
                  <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                    {cid}
                  </span>
                </React.Fragment>
              ))}
              <span className="text-slate-400">→</span>
              <span className="px-1.5 py-0.5 rounded bg-navy-900 text-white font-bold">
                {selectedRoute.depot_id}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Leaflet Canvas */}
      <div className="p-3">
        <div ref={mapContainerRef} className={`w-full ${heightClass} rounded-xl border border-slate-200`} />
      </div>

      {/* Route Visibility Toggles */}
      {routes.length > 0 && (
        <div className="px-5 pb-4 pt-1 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">Routes:</span>
          {routes.map((r) => {
            const hidden = !!hiddenVehicles[r.vehicle_id];
            const isSel = selectedRoute && selectedRoute.vehicle_id === r.vehicle_id;
            const altCount = getRouteAlternatives(r).length;
            return (
              <button
                key={r.vehicle_id}
                onClick={() => toggleVehicle(r.vehicle_id)}
                className={`inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full border transition-all ${
                  hidden
                    ? 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                    : isSel
                    ? 'bg-navy-900 text-white border-navy-900 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 shadow-xs'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: hidden ? '#cbd5e1' : r.color }}
                />
                {r.vehicle_id}
                <span className={`text-[11px] font-medium ${isSel ? 'text-slate-300' : 'text-slate-400'}`}>
                  ({r.depot_id} · {r.stop_count} stops · {r.distance_km.toFixed(1)} km
                  {altCount > 1 ? ` · ${altCount} alts` : ''})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
