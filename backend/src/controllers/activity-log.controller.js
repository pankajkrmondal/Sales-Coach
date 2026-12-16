import catchAsync from '../utils/catchAsync.js';
import * as activityLog from '../services/activity-log/activity-log.service.js';

export const list = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await activityLog.list(req.user, req.validated || {})) });
});

export const getDetail = catchAsync(async (req, res) => {
  res.json({ success: true, ...(await activityLog.getDetail(req.user, req.params.id)) });
});
