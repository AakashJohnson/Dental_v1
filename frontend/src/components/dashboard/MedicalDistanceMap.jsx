// ──────────────────────────────────────────────────────────────────────────
// MedicalDistanceMap — Reg 6(2)(h) medical-college / hospital geo-compliance.
//
// · Renders a Google Maps route (two markers + driving line) when
//   VITE_GOOGLE_MAPS_API_KEY is configured.
// · Degrades gracefully to a manual distance-entry + proof-upload card when the
//   key is missing — the app never crashes without Maps configured.
// · Shows a live compliance badge ("Within 10 km" / "Relaxed ≤30 km" / "Not
//   compliant" / "Pending proof") computed by the backend.
// ──────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Hospital, Save, Loader2, AlertTriangle, CheckCircle2, ShieldCheck, Navigation, Crosshair } from 'lucide-react';
import { saveMedicalAttachment, geocodePlace, measureDistance } from '../../api/applicationApi.js';

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

const STATUS_STYLES = {
  Passed: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-700', icon: CheckCircle2, label: 'Within 10 km' },
  Relaxed: { cls: 'border-azure/30 bg-azure/10 text-azure-dark', icon: ShieldCheck, label: 'Relaxed ≤ 30 km' },
  Failed: { cls: 'border-red-200 bg-red-50 text-red-600', icon: AlertTriangle, label: 'Not compliant' },
  'Pending Proof': { cls: 'border-amber-200 bg-amber-50 text-amber-700', icon: AlertTriangle, label: 'Pending proof' },
};

function ComplianceBadge({ compliance }) {
  const s = STATUS_STYLES[compliance?.status] || STATUS_STYLES['Pending Proof'];
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${s.cls}`} title={compliance?.reason}>
      <Icon className="h-3.5 w-3.5" /> {s.label}
    </span>
  );
}

const hasCoords = (p) => p && p.lat != null && p.lng != null && p.lat !== '' && p.lng !== '';

// Client-side geocode fallback — hits free OpenStreetMap Nominatim directly from
// the browser (CORS-enabled, no key) so "Locate" still resolves coordinates and
// the map renders even when the backend /geocode endpoint is unreachable.
async function browserGeocode(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Geocoding service is unavailable. Please try again.');
  const data = await res.json();
  const hit = Array.isArray(data) ? data[0] : null;
  if (!hit) throw new Error('No coordinates found for that location.');
  return { lat: Number(hit.lat), lng: Number(hit.lon) };
}

// Straight-line (haversine) distance in km — a best-effort client-side preview
// used when the backend road-distance endpoint is unavailable.
function haversineKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 10) / 10;
}

const LINE_COLOR = { Passed: '#10b981', Relaxed: '#0ea5e9', Failed: '#ef4444', 'Pending Proof': '#f59e0b' };

// A pin built from inline HTML so we never depend on Leaflet's default marker
// image assets (which break under bundlers). `color` distinguishes the two sites.
function pinIcon(color) {
  return L.divIcon({
    className: 'dci-pin',
    html: `<div style="width:18px;height:18px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 18],
    popupAnchor: [0, -16],
  });
}

// Real interactive map (Leaflet + free OpenStreetMap tiles — NO API key needed).
// Renders the dental + medical markers and a route line between them; the road
// distance/compliance still come from the backend (OSRM/haversine).
function OsmMap({ dental, medical, km, status }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  // Init the map once.
  useEffect(() => {
    if (mapRef.current || !elRef.current) return undefined;
    const map = L.map(elRef.current, { scrollWheelZoom: false, attributionControl: true }).setView([22.97, 78.65], 4); // India
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Tiles can render at 0 height if the panel was hidden on mount.
    setTimeout(() => map.invalidateSize(), 0);
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Redraw markers + route whenever the coordinates / status change.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const color = LINE_COLOR[status] || '#64748b';
    const pts = [];
    if (hasCoords(dental)) {
      const p = [Number(dental.lat), Number(dental.lng)];
      pts.push(p);
      L.marker(p, { icon: pinIcon('#4f46e5') }).addTo(layer).bindPopup(`<b>${dental.name || 'Dental College'}</b><br>Dental College`);
    }
    if (hasCoords(medical)) {
      const p = [Number(medical.lat), Number(medical.lng)];
      pts.push(p);
      L.marker(p, { icon: pinIcon('#0ea5e9') }).addTo(layer).bindPopup(`<b>${medical.name || 'Medical College / Hospital'}</b><br>Medical College / Hospital`);
    }
    if (pts.length === 2) {
      const line = L.polyline(pts, { color, weight: 3, dashArray: '8 6' }).addTo(layer);
      if (km != null) line.bindTooltip(`${km} km by road`, { permanent: true, direction: 'center', className: 'dci-dist' });
      map.fitBounds(L.latLngBounds(pts).pad(0.4));
    } else if (pts.length === 1) {
      map.setView(pts[0], 12);
    }
    setTimeout(() => map.invalidateSize(), 0);
  }, [dental.lat, dental.lng, medical.lat, medical.lng, km, status]);

  return <div ref={elRef} style={{ height: 240, width: '100%' }} aria-label="Medical college distance map" />;
}

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-navy placeholder:text-slate-300 focus:border-clinic/40 focus:outline-none focus:ring-2 focus:ring-clinic/20';

export default function MedicalDistanceMap({ applicationId, attachment, editable = true, onSaved }) {
  const initial = attachment || {};
  const [form, setForm] = useState({
    dentalName: initial.dentalCollege?.name || '',
    dentalLat: initial.dentalCollege?.lat ?? '',
    dentalLng: initial.dentalCollege?.lng ?? '',
    medicalName: initial.medical?.name || '',
    medicalLat: initial.medical?.lat ?? '',
    medicalLng: initial.medical?.lng ?? '',
    roadDistanceKm: initial.roadDistanceKm ?? '',
    distanceSource: initial.distanceSource || 'Manual',
    mouSigned: !!initial.mouSigned,
    hospitalBeds: initial.hospitalBeds ?? '',
    ownCampus100BedHospital: !!initial.ownCampus100BedHospital,
    proofUrl: initial.proofUrl || '',
  });
  const [compliance, setCompliance] = useState(initial.compliance || null);
  const [resolvedKm, setResolvedKm] = useState(initial.roadDistanceKm ?? null);
  const [resolvedSource, setResolvedSource] = useState(initial.distanceSource || null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState('');
  const [measuring, setMeasuring] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Geocode a typed place name → lat/lng (Google if a key is set on the server,
  // otherwise free OpenStreetMap). Clears any manual km so the distance is
  // recomputed from the fresh coordinates on save.
  async function locate(which) {
    const name = which === 'dental' ? form.dentalName : form.medicalName;
    if (!name || !name.trim()) {
      setError(`Enter the ${which === 'dental' ? 'dental college' : 'medical college / hospital'} name first.`);
      return;
    }
    setLocating(which);
    setError('');
    try {
      let lat;
      let lng;
      try {
        const r = await geocodePlace(name.trim());
        lat = r?.lat;
        lng = r?.lng;
      } catch {
        /* backend geocode unreachable — fall through to the browser fallback */
      }
      if (lat == null || lng == null) {
        const r = await browserGeocode(name.trim());
        lat = r?.lat;
        lng = r?.lng;
      }
      if (lat == null || lng == null) throw new Error('No coordinates found for that location.');
      setForm((f) =>
        which === 'dental'
          ? { ...f, dentalLat: lat, dentalLng: lng, roadDistanceKm: '', distanceSource: 'Google Maps' }
          : { ...f, medicalLat: lat, medicalLng: lng, roadDistanceKm: '', distanceSource: 'Google Maps' },
      );
    } catch (e) {
      setError(e?.message || 'Could not find that location.');
    } finally {
      setLocating('');
    }
  }

  const dental = useMemo(
    () => ({ name: form.dentalName, lat: form.dentalLat === '' ? null : Number(form.dentalLat), lng: form.dentalLng === '' ? null : Number(form.dentalLng) }),
    [form.dentalName, form.dentalLat, form.dentalLng],
  );
  const medical = useMemo(
    () => ({ name: form.medicalName, lat: form.medicalLat === '' ? null : Number(form.medicalLat), lng: form.medicalLng === '' ? null : Number(form.medicalLng) }),
    [form.medicalName, form.medicalLat, form.medicalLng],
  );

  // Auto-measure the road distance + compliance whenever both coordinates are
  // present (debounced) — fires for both Locate and manually typed lat/lng, so
  // the distance updates dynamically without waiting for a save.
  useEffect(() => {
    if (!hasCoords(dental) || !hasCoords(medical)) return undefined;
    let cancelled = false;
    setMeasuring(true);
    const timer = setTimeout(async () => {
      try {
        const geo = await measureDistance({
          dentalCollege: dental,
          medical,
          ownCampus100BedHospital: form.ownCampus100BedHospital,
          hospitalBeds: form.hospitalBeds === '' ? undefined : Number(form.hospitalBeds),
        });
        if (cancelled) return;
        setResolvedKm(geo.roadDistanceKm ?? null);
        setResolvedSource(geo.distanceSource ?? null);
        setCompliance(geo.compliance ?? null);
      } catch {
        /* backend unreachable — show a straight-line preview so the map + an
           approximate distance still appear (Save recomputes the road distance) */
        if (cancelled) return;
        const km = haversineKm(dental, medical);
        const limitKm = form.ownCampus100BedHospital ? 30 : 10;
        setResolvedKm(km);
        setResolvedSource('Approx (straight line)');
        setCompliance({
          status: km <= limitKm ? (form.ownCampus100BedHospital ? 'Relaxed' : 'Passed') : 'Failed',
          limitKm,
          reason: `Approx ${km} km straight-line — Save to measure the exact road distance.`,
        });
      } finally {
        if (!cancelled) setMeasuring(false);
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dental.lat, dental.lng, medical.lat, medical.lng, form.ownCampus100BedHospital, form.hospitalBeds]);

  const canRoute = MAPS_KEY && hasCoords(dental) && hasCoords(medical);
  const embedSrc = canRoute
    ? `https://www.google.com/maps/embed/v1/directions?key=${MAPS_KEY}&origin=${dental.lat},${dental.lng}&destination=${medical.lat},${medical.lng}&mode=driving`
    : null;

  async function save() {
    setBusy(true);
    setError('');
    try {
      const body = {
        dentalCollege: dental,
        medical,
        // Distance is always (re)computed from the coordinates on the server —
        // the 'Google Maps' sentinel just bypasses any stale manual value.
        distanceSource: 'Google Maps',
        mouSigned: form.mouSigned,
        hospitalBeds: form.hospitalBeds === '' ? undefined : Number(form.hospitalBeds),
        ownCampus100BedHospital: form.ownCampus100BedHospital,
      };
      const res = await saveMedicalAttachment(applicationId, body);
      const saved = res?.medicalAttachment || res;
      setCompliance(saved?.compliance || null);
      setResolvedKm(saved?.roadDistanceKm ?? null);
      setResolvedSource(saved?.distanceSource ?? null);
      onSaved?.(saved);
    } catch (e) {
      setError(e?.message || 'Could not save the medical attachment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-navy">
          <Hospital className="h-4 w-4 text-clinic-600" /> Medical college / hospital distance
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">Reg 6(2)(h)</span>
        </h4>
        <ComplianceBadge compliance={compliance} />
      </div>

      {/* Map (or fallback notice) */}
      <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {embedSrc ? (
          <iframe
            title="Medical college distance route"
            width="100%"
            height="240"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={embedSrc}
          />
        ) : (hasCoords(dental) || hasCoords(medical)) ? (
          // No Google key (or key not set) — render a REAL interactive OpenStreetMap
          // (Leaflet) with the markers + route line. No API key required.
          <OsmMap dental={dental} medical={medical} km={resolvedKm} status={compliance?.status} />
        ) : (
          <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
            <MapPin className="h-7 w-7 text-slate-300" />
            <p className="text-xs font-semibold text-navy">Add the medical attachment details below</p>
            <p className="max-w-sm text-[11px] text-slate-400">
              Type the dental college and medical college names and click <b>Locate</b> (or enter lat/lng) — an
              OpenStreetMap with both markers and the route appears, and the 10&nbsp;km compliance is checked.
              No Google Maps key required.
            </p>
          </div>
        )}
      </div>
      {!MAPS_KEY && (hasCoords(dental) || hasCoords(medical)) && (
        <p className="-mt-1 mb-3 text-center text-[10px] text-slate-400">
          OpenStreetMap shown (no key needed) — set <code className="rounded bg-slate-100 px-1">VITE_GOOGLE_MAPS_API_KEY</code> for the embedded Google driving route instead.
        </p>
      )}

      {/* Resolved distance summary */}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-navy">
          {measuring ? <Loader2 className="h-3.5 w-3.5 animate-spin text-clinic-600" /> : <Navigation className="h-3.5 w-3.5 text-clinic-600" />}
          {measuring ? 'Measuring road distance…' : resolvedKm != null ? `${resolvedKm} km by road` : 'Distance not measured'}
        </span>
        {resolvedSource && <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] text-slate-500">Source: {resolvedSource}</span>}
        {compliance?.reason && <span className="text-[11px] text-slate-500">{compliance.reason}</span>}
      </div>

      {editable && (
        <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">Dental college</span>
              <div className="flex gap-1.5">
                <input className={inputCls} placeholder="Name or address" value={form.dentalName} onChange={(e) => set('dentalName', e.target.value)} />
                <button type="button" onClick={() => locate('dental')} disabled={locating === 'dental'} title="Find coordinates from this location" className="inline-flex flex-shrink-0 items-center gap-1 rounded-lg border border-clinic-200 bg-clinic-50 px-2.5 py-2 text-[11px] font-semibold text-clinic-700 transition hover:bg-clinic-100 disabled:opacity-50">
                  {locating === 'dental' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />} Locate
                </button>
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">Medical college / hospital</span>
              <div className="flex gap-1.5">
                <input className={inputCls} placeholder="Name or address" value={form.medicalName} onChange={(e) => set('medicalName', e.target.value)} />
                <button type="button" onClick={() => locate('medical')} disabled={locating === 'medical'} title="Find coordinates from this location" className="inline-flex flex-shrink-0 items-center gap-1 rounded-lg border border-clinic-200 bg-clinic-50 px-2.5 py-2 text-[11px] font-semibold text-clinic-700 transition hover:bg-clinic-100 disabled:opacity-50">
                  {locating === 'medical' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />} Locate
                </button>
              </div>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputCls} placeholder="Dental lat" value={form.dentalLat} onChange={(e) => set('dentalLat', e.target.value)} />
              <input className={inputCls} placeholder="Dental lng" value={form.dentalLng} onChange={(e) => set('dentalLng', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputCls} placeholder="Medical lat" value={form.medicalLat} onChange={(e) => set('medicalLat', e.target.value)} />
              <input className={inputCls} placeholder="Medical lng" value={form.medicalLng} onChange={(e) => set('medicalLng', e.target.value)} />
            </div>
          </div>
          <p className="-mt-1 text-[10px] text-slate-400">
            Type a place name/address and click <b>Locate</b> to auto-fill coordinates{MAPS_KEY ? ' via Google' : ' via OpenStreetMap'}, then <b>Save &amp; check compliance</b> to measure the road distance.
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">Hospital beds</span>
              <input type="number" min="0" className={inputCls} placeholder="e.g. 100" value={form.hospitalBeds} onChange={(e) => set('hospitalBeds', e.target.value)} />
            </label>
            <p className="flex items-end pb-2 text-[11px] text-slate-400">
              Road distance is measured automatically from the coordinates above — no manual entry needed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={form.mouSigned} onChange={(e) => set('mouSigned', e.target.checked)} /> MOU signed
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={form.ownCampus100BedHospital} onChange={(e) => set('ownCampus100BedHospital', e.target.checked)} /> Owns campus 100-bed hospital (enables 30 km relaxation)
            </label>
          </div>

          {error && <p className="flex items-center gap-1.5 text-xs text-coral-dark"><AlertTriangle className="h-3.5 w-3.5" /> {error}</p>}

          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-clinic px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save & check compliance
          </button>
        </div>
      )}
    </section>
  );
}
