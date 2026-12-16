import { useState, useEffect } from 'react';

const RESOURCE_TYPES = ['PRODUCT', 'PROGRAM', 'TEAM', 'ENROLLMENT', 'SETTINGS'];
const ACTIONS = ['CREATE', 'UPDATE', 'DELETE'];

const ACTION_COLORS = {
  CREATE: 'bg-green-100 text-green-800',
  UPDATE: 'bg-amber-100 text-amber-800',
  DELETE: 'bg-red-100 text-red-800',
};

export default function ActivityLog() {
  const [activities, setActivities] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedActivity, setSelectedActivity] = useState(null);

  // Filters
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [resourceType, setResourceType] = useState('');
  const [action, setAction] = useState('');
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);

  const fetchActivities = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        from: fromDate,
        to: toDate,
        limit,
        offset,
      });
      if (resourceType) params.append('resourceType', resourceType);
      if (action) params.append('action', action);

      const res = await fetch(`/api/admin/activity-log?${params}`, {
        credentials: 'include',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to load activities');
      }

      const data = await res.json();
      setActivities(data.activities || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, [fromDate, toDate, resourceType, action, limit, offset]);

  const handleResetFilters = () => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    setFromDate(d.toISOString().split('T')[0]);
    setToDate(new Date().toISOString().split('T')[0]);
    setResourceType('');
    setAction('');
    setOffset(0);
  };

  return (
    <div className="p-6 bg-white rounded-lg">
      <h1 className="text-2xl font-bold mb-6">Activity Log</h1>

      {/* Filters */}
      <div className="bg-gray-50 p-4 rounded mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setOffset(0); }}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setOffset(0); }}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Resource Type</label>
            <select
              value={resourceType}
              onChange={(e) => { setResourceType(e.target.value); setOffset(0); }}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            >
              <option value="">All</option>
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Action</label>
            <select
              value={action}
              onChange={(e) => { setAction(e.target.value); setOffset(0); }}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            >
              <option value="">All</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={handleResetFilters}
              className="w-full px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded text-sm font-medium"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="text-center py-8 text-gray-500">
          <div className="animate-spin inline-block w-6 h-6 border-2 border-gray-300 border-t-gray-600 rounded-full"></div>
          <p className="mt-2">Loading activities...</p>
        </div>
      )}

      {/* Table */}
      {!loading && activities.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 border-b">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Timestamp</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">User</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Action</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Resource Type</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Resource Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Changes</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Action</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((activity) => (
                  <tr key={activity.id} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {new Date(activity.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-900 font-medium">{activity.user.name}</div>
                      <div className="text-xs text-gray-500">{activity.user.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${ACTION_COLORS[activity.action]}`}>
                        {activity.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{activity.resource_type}</td>
                    <td className="px-4 py-3 text-gray-900 font-medium">{activity.resource_name}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {activity.changes_summary || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelectedActivity(activity)}
                        className="text-blue-600 hover:text-blue-800 font-medium text-xs"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
            <div>
              Showing {offset + 1} to {Math.min(offset + limit, total)} of {total} activities
            </div>
            <div className="space-x-2">
              <button
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
                className="px-3 py-1 bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 text-gray-800 rounded text-xs"
              >
                Previous
              </button>
              <button
                disabled={offset + limit >= total}
                onClick={() => setOffset(offset + limit)}
                className="px-3 py-1 bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 text-gray-800 rounded text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {/* Empty state */}
      {!loading && activities.length === 0 && !error && (
        <div className="text-center py-12 text-gray-500">
          <p className="text-lg font-medium">No activities in this date range</p>
          <p className="text-sm mt-1">Try adjusting your filters</p>
        </div>
      )}

      {/* Detail Modal */}
      {selectedActivity && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedActivity(null)}
        >
          <div
            className="bg-white rounded-lg max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-gray-50 border-b p-4 flex justify-between items-center">
              <h2 className="text-lg font-semibold">Activity Detail</h2>
              <button
                onClick={() => setSelectedActivity(null)}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Timestamp</label>
                  <p className="text-sm text-gray-900">
                    {new Date(selectedActivity.created_at).toLocaleString()}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">User</label>
                  <p className="text-sm text-gray-900">{selectedActivity.user.name}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Action</label>
                  <p className="text-sm text-gray-900">{selectedActivity.action}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Resource</label>
                  <p className="text-sm text-gray-900">
                    {selectedActivity.resource_type}: {selectedActivity.resource_name}
                  </p>
                </div>
              </div>

              {selectedActivity.before_state && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Before State</label>
                  <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto text-gray-800 border">
                    {JSON.stringify(selectedActivity.before_state, null, 2)}
                  </pre>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">After State</label>
                <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto text-gray-800 border">
                  {JSON.stringify(selectedActivity.after_state, null, 2)}
                </pre>
              </div>
            </div>

            <div className="bg-gray-50 border-t p-4 flex justify-end">
              <button
                onClick={() => setSelectedActivity(null)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded font-medium text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
