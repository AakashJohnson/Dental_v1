import Workflow from '../models/Workflow.js';
import College from '../models/College.js';
import DocumentFamily from '../models/DocumentFamily.js';
import SiteContent from '../models/SiteContent.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { computeKpis, computeStateDistribution } from './analytics.controller.js';

async function val(key, fallback = []) {
  const doc = await SiteContent.findOne({ key, isActive: true }).lean();
  return doc ? doc.value : fallback;
}

// Aggregated landing-page payload (documentation 6.1).
export const home = asyncHandler(async (req, res) => {
  const [taglines, trustBar, kpis, stateDistribution, featuredColleges, workflows, documentFamilies, personas, aiAgents] =
    await Promise.all([
      val('taglines'),
      val('trust_bar'),
      computeKpis(),
      computeStateDistribution(),
      College.find().sort({ chairs: -1 }).limit(6).lean(),
      Workflow.find({ isActive: true }).sort({ n: 1 }).lean(),
      DocumentFamily.find({ isActive: true }).sort({ order: 1 }).lean(),
      val('personas'),
      val('ai_agents'),
    ]);

  return ok(res, {
    taglines,
    trustBar,
    kpis,
    stateDistribution,
    featuredColleges: featuredColleges.map((c) => ({
      id: c._id,
      name: c.name,
      city: c.city,
      state: c.state,
      grade: c.grade,
      intake: c.intake,
      chairs: c.chairs,
      beds: c.beds,
      established: c.establishedYear,
      status: c.status,
      programs: c.programs,
    })),
    workflows,
    documentFamilies,
    personas,
    aiAgents,
  });
});
