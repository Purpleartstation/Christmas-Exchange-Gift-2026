import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';
import { adminFetchUnsealedAssignments } from '../services/exchangeService';
import {
  DEFAULT_EVENT_ID,
  type AdminUnsealedAssignment,
  type AppPage,
  type ExchangeEvent,
} from '../types/exchange';

interface AdminAssignmentsPageProps {
  event: ExchangeEvent | null;
  onNavigate: (page: AppPage) => void;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function AdminAssignmentsPage({ event, onNavigate }: AdminAssignmentsPageProps) {
  const [rows, setRows] = useState<AdminUnsealedAssignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventId = event?.eventId || DEFAULT_EVENT_ID;

  const loadAssignments = useCallback(async () => {
    if (!event?.drawLocked) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetchUnsealedAssignments(eventId);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [event?.drawLocked, eventId]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleExportCsv = () => {
    const header = [
      'Giver Name',
      'Recipient Codename',
      'Recipient Real Name',
      'Recipient Wishlist',
      'Spin Status',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...rows.map((r) =>
        [
          r.giverName,
          r.recipientName || '',
          r.recipientRealName || '',
          r.recipientWishlist.join('; '),
          r.spinStatus,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${eventId}-assignments.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Admin Dashboard</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            Assignment Management
          </h1>
          <p className="text-xs text-[#57534E]">
            Admin-only view of complete giver-to-recipient pairings. Keep this list private.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAssignments()}
            disabled={loading || !event?.drawLocked}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E6DFD5] rounded-xl text-xs sm:text-sm font-medium hover:bg-[#F3EFEA] disabled:opacity-50 min-h-[42px]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1B4332] text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#143326] disabled:opacity-50 min-h-[42px]"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-4 text-sm text-[#9B2226]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E6DFD5] rounded-2xl overflow-hidden">
        {!event?.drawLocked ? (
          <div className="p-10 text-center text-sm text-[#57534E]">
            Assignments have not been generated yet. Start the draw from the Admin Dashboard once at
            least 2 participants have registered.
          </div>
        ) : loading && rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#57534E]">
            Loading unsealed assignment records...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#57534E]">
            No assignment records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6DFD5] bg-[#FAF8F5] text-xs font-semibold text-[#57534E]">
                  <th className="py-3 px-4">Giver</th>
                  <th className="py-3 px-4">Recipient Codename</th>
                  <th className="py-3 px-4">Recipient Real Name</th>
                  <th className="py-3 px-4">Recipient Wishlist</th>
                  <th className="py-3 px-4">Spin Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD5] text-sm">
                {rows.map((row) => (
                  <tr key={row.assignmentId} className="hover:bg-[#FAF8F5]/70">
                    <td className="py-3.5 px-4 font-medium text-[#1C1917] whitespace-nowrap">
                      {row.giverName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#9B2226] whitespace-nowrap">
                      {row.recipientName}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1B4332] whitespace-nowrap">
                      {row.recipientRealName || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-[#57534E]">
                      {row.recipientWishlist.join(', ')}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          row.spinStatus === 'completed' ? 'text-[#1B4332]' : 'text-[#57534E]'
                        }`}
                      >
                        {row.spinStatus === 'completed' ? 'Completed' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
