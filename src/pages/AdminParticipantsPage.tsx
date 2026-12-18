import React, { useMemo, useState } from 'react';
import { ArrowLeft, Eye, Search, Trash2, UserCheck, UserX, X } from 'lucide-react';
import {
  adminRemoveParticipant,
  adminSetParticipantStatus,
} from '../services/exchangeService';
import {
  DEFAULT_EVENT_ID,
  type AppPage,
  type ExchangeEvent,
  type ParticipantRecord,
} from '../types/exchange';

interface AdminParticipantsPageProps {
  event: ExchangeEvent | null;
  participants: ParticipantRecord[];
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

export function AdminParticipantsPage({
  event,
  participants,
  onNavigate,
  onSuccessToast,
}: AdminParticipantsPageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWishlist, setSelectedWishlist] = useState<ParticipantRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const drawLocked = Boolean(event?.drawLocked);
  const eventId = event?.eventId || DEFAULT_EVENT_ID;

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        (p.anonymousName || '').toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [participants, searchTerm]);

  const handleToggleStatus = async (p: ParticipantRecord) => {
    if (drawLocked) return;
    setError(null);
    setBusyId(p.participantId);
    try {
      const next = p.registrationStatus === 'approved' ? 'deactivated' : 'approved';
      await adminSetParticipantStatus(eventId, p, next);
      onSuccessToast(
        next === 'approved'
          ? `${p.fullName} reactivated.`
          : `${p.fullName} deactivated before the draw.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update participant status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (p: ParticipantRecord) => {
    if (drawLocked) return;
    setError(null);
    setBusyId(p.participantId);
    try {
      await adminRemoveParticipant(eventId, p);
      onSuccessToast(`${p.fullName} removed from the event.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove participant.');
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (p: ParticipantRecord): string => {
    try {
      if (p.createdAt && typeof p.createdAt.toDate === 'function') {
        return p.createdAt.toDate().toLocaleDateString();
      }
    } catch {
      // ignore
    }
    return '—';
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
            Participant Management
          </h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name or email..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E6DFD5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
          />
        </div>
      </div>

      {drawLocked && (
        <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-4 text-sm text-[#57534E]">
          The draw has started and assignments are sealed. Participant additions, removals, and
          deactivations are locked to protect assignment integrity.
        </div>
      )}

      {error && (
        <div className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-4 text-sm text-[#9B2226]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E6DFD5] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#57534E]">
            {participants.length === 0
              ? 'No participants have registered yet.'
              : 'No participants match your search.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6DFD5] bg-[#FAF8F5] text-xs font-semibold text-[#57534E]">
                  <th className="py-3 px-4">Participant Name</th>
                  <th className="py-3 px-4">Anonymous Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Wishlist</th>
                  <th className="py-3 px-4">Registration Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD5] text-sm">
                {filtered.map((p) => {
                  const busy = busyId === p.participantId;
                  return (
                    <tr key={p.participantId} className="hover:bg-[#FAF8F5]/70">
                      <td className="py-3.5 px-4 font-medium text-[#1C1917] whitespace-nowrap">
                        {p.fullName}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#1B4332] whitespace-nowrap">
                        {p.anonymousName || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#57534E] whitespace-nowrap">{p.email}</td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedWishlist(p)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] hover:underline min-h-[36px]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{p.wishlist.length} items</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#57534E] whitespace-nowrap">
                        {formatDate(p)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            p.registrationStatus === 'approved'
                              ? 'text-[#1B4332]'
                              : 'text-[#9B2226]'
                          }`}
                        >
                          {p.registrationStatus === 'approved' ? 'Approved' : 'Deactivated'}
                        </span>
                        <span className="text-xs text-[#57534E] ml-2">
                          · {p.spinStatus === 'completed' ? 'Spun' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={drawLocked || busy}
                            onClick={() => handleToggleStatus(p)}
                            title={
                              p.registrationStatus === 'approved'
                                ? 'Deactivate participant'
                                : 'Reactivate participant'
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E6DFD5] rounded-lg text-xs font-medium hover:bg-[#F3EFEA] disabled:opacity-40 min-h-[36px]"
                          >
                            {p.registrationStatus === 'approved' ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={drawLocked || busy}
                            onClick={() => handleDelete(p)}
                            aria-label={`Remove ${p.fullName}`}
                            className="p-2 border border-[#E6DFD5] rounded-lg text-[#57534E] hover:text-[#9B2226] hover:bg-[#F3EFEA] disabled:opacity-40 min-h-[36px] min-w-[36px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Wishlist Modal */}
      {selectedWishlist && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E6DFD5] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                {selectedWishlist.fullName}&apos;s Wishlist
              </h2>
              <button
                type="button"
                onClick={() => setSelectedWishlist(null)}
                aria-label="Close wishlist"
                className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#F3EFEA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
              {selectedWishlist.wishlist.map((item, idx) => (
                <li key={idx} className="py-2.5 text-sm text-[#1C1917]">
                  {item}
                </li>
              ))}
            </ul>
            {selectedWishlist.wishlistImageUrl && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#57534E]">Reference Picture</div>
                <img
                  src={selectedWishlist.wishlistImageUrl}
                  alt={`${selectedWishlist.fullName}'s gift reference`}
                  referrerPolicy="no-referrer"
                  className="max-h-56 w-auto rounded-xl object-contain border border-[#E6DFD5] bg-[#FAF8F5]"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setSelectedWishlist(null)}
              className="w-full py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-xl hover:bg-[#143326] min-h-[44px]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
