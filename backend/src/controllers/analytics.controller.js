import College from '../models/College.js';
import Application from '../models/Application.js';
import InspectionSession from '../models/InspectionSession.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';

export async function computeKpis() {
  const [colleges, statesAgg, rated, applicationsThisCycle, inspectionsAi, chairsAgg] = await Promise.all([
    College.countDocuments(),
    College.distinct('state'),
    College.countDocuments({ grade: { $in: ['A', 'B', 'C', 'D'] } }),
    Application.countDocuments({ academicYear: String(new Date().getFullYear()) }),
    InspectionSession.countDocuments({ status: { $in: ['Completed', 'Submitted', 'Reviewed', 'Accepted'] } }),
    College.aggregate([{ $group: { _id: null, chairs: { $sum: '$chairs' } } }]),
  ]);
  return {
    colleges,
    states: statesAgg.filter(Boolean).length,
    rated,
    applicationsThisCycle,
    chairsInspected: chairsAgg[0]?.chairs || 0,
    inspectionsAi,
  };
}

export const kpis = asyncHandler(async (req, res) => ok(res, await computeKpis()));

export async function computeStateDistribution(query = {}) {
  const match = {};
  if (query.status) match.status = query.status;
  const rows = await College.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$state',
        total: { $sum: 1 },
        rated: { $sum: { $cond: [{ $in: ['$grade', ['A', 'B', 'C', 'D']] }, 1, 0] } },
        gradeA: { $sum: { $cond: [{ $eq: ['$grade', 'A'] }, 1, 0] } },
      },
    },
    { $project: { _id: 0, state: '$_id', total: 1, rated: 1, gradeA: 1 } },
    { $sort: { total: -1 } },
  ]);
  return rows;
}

export const stateDistribution = asyncHandler(async (req, res) =>
  ok(res, await computeStateDistribution(req.query))
);
