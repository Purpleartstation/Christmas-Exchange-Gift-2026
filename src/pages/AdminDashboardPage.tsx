import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Pause,
  Play,
  Settings,
  SkipForward,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  adminAdvanceTurn,
  adminCompleteEvent,
  adminGenerateAndStartDraw,
  adminTogglePause,
  initializeDefaultEvent,
} from '../services/exchangeService';
import {
  DEFAULT_EVENT_ID,
  GIFT_BUDGET_PHP,
  type AppPage,
  type ExchangeEvent,
  type ParticipantRecord,
} from '../types/exchange';

interface AdminDashboardPageProps {
  adminUid: string;
  event: ExchangeEvent | null;
  participants: ParticipantRecord[];
  hasParticipant: boolean;
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

export function AdminDashboardPage({
  adminUid,
  event,
  participants,
  hasParticipant,
  onNavigate,
  onSuccessToast,
}: AdminDashboardPageProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const approvedParticipants = useMemo(
    () => participants.filter((p) => p.registrationStatus === 'approved'),
    [participants]
  );

  const completedParticipants = useMemo(
    () => approvedParticipants.filter((p) => p.spinStatus === 'completed'),
    [approvedParticipants]
  );

  const remainingParticipants = useMemo(
    () => approvedParticipants.filter((p) => p.spinStatus !== 'completed'),
    [approvedParticipants]
  );

  const currentTurnParticipant = useMemo(() => {
    if (!event || event.eventStatus !== 'Spin in Progress') return null;
    const uid = event.turnOrder[event.currentTurnIndex];
    if (!uid) return null;
    return approvedParticipants.find((p) => p.userId === uid) || null;
  }, [event, approvedParticipants]);

  const eventId = event?.eventId || DEFAULT_EVENT_ID;

  const handleInitEvent = async () => {
    setError(null);
    setBusy(true);
    try {
      await initializeDefaultEvent(adminUid);
      onSuccessToast('Christmas Exchange event initialized and registration opened.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize event.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartSpin = async () => {
    setError(null);
    if (approvedParticipants.length < 2) {
      setError('At least 2 approved participants are required before starting the draw.');
      return;
    }
    if (event?.drawLocked) {
      setError('Assignments are already generated and locked for this event.');
      return;
    }
    setBusy(true);
    try {
      await adminGenerateAndStartDraw(eventId);
      onSuccessToast('Assignments generated securely on the server. Spin the Wheel is now live!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Spin the Wheel.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePause = async () => {
    if (!event) return;
    setError(null);
    setBusy(true);
    try {
      await adminTogglePause(eventId, !event.isPaused);
      onSuccessToast(event.isPaused ? 'Spin event resumed.' : 'Spin event paused.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update pause state.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceTurn = async () => {
    if (!event) return;
    setError(null);
    setBusy(true);
    try {
      const nextIdx = Math.min(event.currentTurnIndex + 1, event.turnOrder.length);
      await adminAdvanceTurn(eventId, nextIdx);
      onSuccessToast('Turn advanced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to advance turn.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteEvent = async () => {
    if (!event) return;
    setError(null);
    setBusy(true);
    try {
      await adminCompleteEvent(eventId);
      onSuccessToast('Christmas Exchange event marked as Completed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete event.');
    } finally {
      setBusy(false);
    }
  };

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            Initialize Your Christmas Exchange
          </h1>
          <p className="text-sm text-[#57534E] max-w-md mx-auto">
            Create the active Christmas Exchange Gift event so participants can begin registering
            with their ₱{GIFT_BUDGET_PHP} wishlists.
          </p>
          {error && (
            <div className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-3 text-sm text-[#9B2226]">
              {error}
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleInitEvent}
            className="px-6 py-3 bg-[#1B4332] text-white text-sm font-semibold rounded-xl hover:bg-[#143326] min-h-[46px]"
          >
            {busy ? 'Creating Event...' : 'Create Active Exchange Event'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E6DFD5] pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#57534E]">
            <span>Organizer Console</span>
            <span aria-hidden="true">·</span>
            <span>{event.eventName}</span>
            <span aria-hidden="true">·</span>
            <span>Budget Cap ₱{GIFT_BUDGET_PHP}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917]">
            Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('admin-participants')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E6DFD5] rounded-xl text-xs sm:text-sm font-medium hover:bg-[#F3EFEA] min-h-[40px]"
          >
            <Users className="w-4 h-4 text-[#1B4332]" />
            <span>Participants</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin-settings')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E6DFD5] rounded-xl text-xs sm:text-sm font-medium hover:bg-[#F3EFEA] min-h-[40px]"
          >
            <Settings className="w-4 h-4 text-[#57534E]" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin-assignments')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E6DFD5] rounded-xl text-xs sm:text-sm font-medium hover:bg-[#F3EFEA] min-h-[40px]"
          >
            <ClipboardList className="w-4 h-4 text-[#9B2226]" />
            <span>Assignments &amp; CSV</span>
          </button>
          {!hasParticipant && !event.drawLocked && event.registrationStatus === 'open' && (
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1B4332] text-white rounded-xl text-xs sm:text-sm font-medium hover:bg-[#143326] min-h-[40px]"
            >
              <span>Join Gift Draw</span>
            </button>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-4 text-sm text-[#9B2226]"
        >
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5">
          <div className="text-xs text-[#57534E]">Approved Participants</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            {approvedParticipants.length}
          </div>
        </div>
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5">
          <div className="text-xs text-[#57534E]">Completed Spins</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#1B4332] mt-1">
            {completedParticipants.length}
          </div>
        </div>
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5">
          <div className="text-xs text-[#57534E]">Remaining</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#9B2226] mt-1">
            {remainingParticipants.length}
          </div>
        </div>
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5">
          <div className="text-xs text-[#57534E]">Event Status</div>
          <div className="text-base sm:text-lg font-semibold text-[#1C1917] mt-1.5">
            {event.eventStatus}
            {event.isPaused ? ' (Paused)' : ''}
          </div>
        </div>
      </section>

      {/* Spin Management Control Panel */}
      <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
              Spin Management
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] mt-1">
              {event.drawLocked
                ? 'Assignments are sealed and locked. Participants cannot be modified or re-drawn.'
                : 'When ready, generate the server-side derangement and activate Spin the Wheel.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('spin')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm font-medium text-[#1C1917] hover:bg-[#F3EFEA] min-h-[44px] whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-[#9B2226]" />
            <span>Open Spin Wheel</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E6DFD5]">
          {!event.drawLocked && (
            <button
              type="button"
              disabled={busy || approvedParticipants.length < 2}
              onClick={handleStartSpin}
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] disabled:opacity-50 min-h-[46px]"
            >
              <Play className="w-4 h-4" />
              <span>{busy ? 'Generating Draw...' : 'Generate Assignments & Start Spin'}</span>
            </button>
          )}

          {event.eventStatus === 'Spin in Progress' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleTogglePause}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E6DFD5] text-sm font-medium rounded-xl hover:bg-[#F3EFEA] min-h-[44px]"
              >
                {event.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                <span>{event.isPaused ? 'Resume Spin' : 'Pause Spin'}</span>
              </button>

              {event.spinMode === 'turn_queue' &&
                event.currentTurnIndex < event.turnOrder.length && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleAdvanceTurn}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E6DFD5] text-sm font-medium rounded-xl hover:bg-[#F3EFEA] min-h-[44px]"
                  >
                    <SkipForward className="w-4 h-4" />
                    <span>Next Turn</span>
                  </button>
                )}

              <button
                type="button"
                disabled={busy}
                onClick={handleCompleteEvent}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B4332] text-white text-sm font-semibold rounded-xl hover:bg-[#143326] min-h-[44px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Complete Event</span>
              </button>
            </>
          )}
        </div>

        {approvedParticipants.length < 2 && !event.drawLocked && (
          <p className="text-xs text-[#9B2226]">
            At least 2 approved participants are required before the draw can start.
          </p>
        )}
      </section>

      {/* Live Turn Progress */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Remaining Participants ({remainingParticipants.length})
          </h3>
          {event.eventStatus === 'Spin in Progress' && currentTurnParticipant && (
            <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-3.5 text-sm">
              <span className="text-[#57534E]">Current Turn: </span>
              <span className="font-semibold text-[#9B2226]">
                {currentTurnParticipant.fullName}
                {currentTurnParticipant.anonymousName
                  ? ` (${currentTurnParticipant.anonymousName})`
                  : ''}
              </span>
            </div>
          )}
          {remainingParticipants.length === 0 ? (
            <p className="text-sm text-[#57534E]">No pending spins remaining.</p>
          ) : (
            <ul className="divide-y divide-[#E6DFD5]">
              {remainingParticipants.map((p) => (
                <li key={p.participantId} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-[#1C1917]">
                    {p.fullName}
                    {p.anonymousName ? (
                      <span className="text-xs text-[#1B4332] ml-1.5">({p.anonymousName})</span>
                    ) : null}
                  </span>
                  <span className="text-xs text-[#57534E]">{p.email}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Completed Spins ({completedParticipants.length})
          </h3>
          {completedParticipants.length === 0 ? (
            <p className="text-sm text-[#57534E]">No spins completed yet.</p>
          ) : (
            <ul className="divide-y divide-[#E6DFD5]">
              {completedParticipants.map((p) => (
                <li key={p.participantId} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-[#1C1917]">
                    {p.fullName}
                    {p.anonymousName ? (
                      <span className="text-xs text-[#1B4332] ml-1.5">({p.anonymousName})</span>
                    ) : null}
                  </span>
                  <span className="text-xs font-medium text-[#1B4332]">Completed</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
