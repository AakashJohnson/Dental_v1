import User from '../models/User.js';
import InspectionSession from '../models/InspectionSession.js';

// Pick the least-loaded active virtual observer (role 'observer', fallback
// 'assessor'/'inspector'). "Load" = number of open allocated sessions.
export async function pickObserver() {
  const candidates = await User.find({ role: { $in: ['observer', 'assessor', 'inspector'] }, isActive: { $ne: false } })
    .select('_id name role')
    .lean();
  if (!candidates.length) return null;

  const openStatuses = ['AwaitingWalkthrough', 'WalkthroughDone', 'AIAnalysed', 'ObserverReview'];
  const loads = await InspectionSession.aggregate([
    { $match: { status: { $in: openStatuses }, allocatedObserverId: { $ne: null } } },
    { $group: { _id: '$allocatedObserverId', n: { $sum: 1 } } },
  ]);
  const loadMap = Object.fromEntries(loads.map((l) => [String(l._id), l.n]));

  // Prefer dedicated observers, then least loaded.
  const rank = { observer: 0, assessor: 1, inspector: 2 };
  candidates.sort((a, b) => {
    const ra = rank[a.role] ?? 9; const rb = rank[b.role] ?? 9;
    if (ra !== rb) return ra - rb;
    return (loadMap[String(a._id)] || 0) - (loadMap[String(b._id)] || 0);
  });
  return candidates[0];
}

// Default inspection time-window: starts ~2 days out at 10:00, open for 3 days.
export function defaultWindow(fromDate = new Date()) {
  const start = new Date(fromDate);
  start.setDate(start.getDate() + 2);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 3);
  end.setHours(18, 0, 0, 0);
  return { start, end };
}

export default { pickObserver, defaultWindow };
