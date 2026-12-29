/** Practise the basics: short warm-up chats on the Sales basics topics (services/drills). */
import catchAsync from '../utils/catchAsync.js';
import * as drills from '../services/drills/drill.service.js';

export const list = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await drills.listDrills(req.user, req.params.programId)) });
});

export const send = catchAsync(async (req, res) => {
  res.json({ success: true, drill: await drills.sendMessage(req.user, req.params.programId, req.params.topicId, req.body) });
});

export const end = catchAsync(async (req, res) => {
  res.json({ success: true, drill: await drills.endDrill(req.user, req.params.programId, req.params.topicId, req.body) });
});
