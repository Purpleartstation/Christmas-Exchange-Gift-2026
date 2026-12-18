import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Gift, PauseCircle, ShieldAlert } from 'lucide-react';
import { CountdownTimer } from '../components/CountdownTimer';
import { SpinWheelCanvas } from '../components/SpinWheelCanvas';
import { executeSpinAndCommit, type SpinResultPayload } from '../services/exchangeService';
import {
  DEFAULT_EVENT_ID,
  GIFT_BUDGET_PHP,
  type AppPage,
  type AssignmentRecord,
  type ExchangeEvent,
  type ParticipantRecord,
  type PublicRosterEntry,
} from '../types/exchange';

interface SpinWheelPageProps {
  event: ExchangeEvent | null;
  roster: PublicRosterEntry[];
  participant: ParticipantRecord | null;
  assignment: AssignmentRecord | null;
  isAdmin: boolean;
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

export function SpinWheelPage({
  event,
  roster,
  participant,
  assignment,
  isAdmin,
  onNavigate,
  onSuccessToast,
}: SpinWheelPageProps) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinTargetName, setSpinTargetName] = useState<string | null>(null);
  const [pendingReveal, setPendingReveal] = useState<SpinResultPayload | null>(null);
  const [animationDone, setAnimationDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hostSpinnerName, setHostSpinnerName] = useState<string | null>(null);

  const eventId = event?.eventId || DEFAULT_EVENT_ID;

  // Map roster entries by ownerUid for O(1) turn lookup without revealing internal IDs in UI
  const rosterByUid = useMemo(() => {
    const map = new Map<string, PublicRosterEntry>();
    for (const entry of roster) {
      map.set(entry.ownerUid, entry);
    }
    return map;
  }, [roster]);

  const currentTurnUid =
    event && event.turnOrder.length > event.currentTurnIndex
      ? event.turnOrder[event.currentTurnIndex]
      : null;

  const currentTurnEntry = currentTurnUid ? rosterByUid.get(currentTurnUid) || null : null;

  // Determine who this SPIN click is executing for:
  // - Regular participant spins for themselves
  // - Admin in live turn-queue mode can spin for the active turn participant if needed
  const myUid = participant?.userId || null;
  const isMyTurnInQueue =
    Boolean(myUid) && currentTurnUid !== null && currentTurnUid === myUid;
  const iAlreadySpun =
    participant?.spinStatus === 'completed' || assignment?.spinStatus === 'completed';

  const targetGiverUid = useMemo(() => {
    if (!event || event.eventStatus !== 'Spin in Progress' || event.isPaused) return null;
    if (myUid && !iAlreadySpun) {
      if (event.spinMode === 'self_service' || isMyTurnInQueue) {
        return myUid;
      }
    }
    if (isAdmin && currentTurnEntry && currentTurnEntry.spinStatus === 'pending') {
      return currentTurnEntry.ownerUid;
    }
    return null;
  }, [event, myUid, iAlreadySpun, isMyTurnInQueue, isAdmin, currentTurnEntry]);

  const activeSpinnerName = useMemo(() => {
    if (hostSpinnerName) return hostSpinnerName;
    if (targetGiverUid) {
      return (
        rosterByUid.get(targetGiverUid)?.displayName ||
        participant?.anonymousName ||
        participant?.fullName ||
        'Current Participant'
      );
    }
    if (currentTurnEntry) return currentTurnEntry.displayName;
    return null;
  }, [hostSpinnerName, targetGiverUid, rosterByUid, participant, currentTurnEntry]);

  const wheelNames = useMemo(() => {
    // Show participant names on the wheel without IDs or numbers.
    // When spinning for a specific giver, exclude giver's own name or keep full pool?
    // Keeping all approved participant names shows the whole group on the wheel, while
    // the server guarantees nobody ever lands on themselves.
    return roster.map((r) => r.displayName);
  }, [roster]);

  const disabledReason = useMemo(() => {
    if (!event) return 'Waiting for organizer to initialize the event.';
    if (event.eventStatus === 'Completed') {
      return 'This Christmas exchange draw is complete.';
    }
    if (event.eventStatus !== 'Spin in Progress') {
      return 'The Spin the Wheel event has not started yet. Please check back at the scheduled time.';
    }
    if (event.isPaused) {
      return 'The spin event is currently paused by the organizer.';
    }
    if (roster.length < 2) {
      return 'At least 2 participants are required to spin.';
    }
    if (myUid && iAlreadySpun && !isAdmin) {
      return 'You have already completed your spin.';
    }
    if (myUid && !iAlreadySpun && event.spinMode === 'turn_queue' && !isMyTurnInQueue && !isAdmin) {
      return currentTurnEntry
        ? `Waiting for ${currentTurnEntry.displayName} to finish their turn.`
        : 'Waiting for your turn in the queue.';
    }
    if (!targetGiverUid) {
      return isAdmin
        ? 'All participants in the current queue have completed their spins.'
        : 'Register as a participant to spin the wheel.';
    }
    return null;
  }, [
    event,
    roster.length,
    myUid,
    iAlreadySpun,
    isAdmin,
    isMyTurnInQueue,
    currentTurnEntry,
    targetGiverUid,
  ]);

  // If user reloads after already completing spin, ensure UI doesn't get stuck
  useEffect(() => {
    if (!isSpinning && assignment?.spinStatus === 'completed' && !pendingReveal) {
      // Handled gracefully in the reveal banner below
    }
  }, [isSpinning, assignment, pendingReveal]);

  const handleSpinClick = async () => {
    if (!targetGiverUid || isSpinning) return;
    setError(null);
    setAnimationDone(false);
    setPendingReveal(null);

    const spinnerDisplay =
      rosterByUid.get(targetGiverUid)?.displayName ||
      participant?.anonymousName ||
      participant?.fullName ||
      'Participant';
    setHostSpinnerName(spinnerDisplay);
    setIsSpinning(true);

    try {
      const result = await executeSpinAndCommit(eventId, targetGiverUid);
      setSpinTargetName(result.recipientName);
      setPendingReveal(result);

      if (result.alreadyCompleted) {
        setIsSpinning(false);
        setAnimationDone(true);
      }
    } catch (err) {
      setIsSpinning(false);
      setSpinTargetName(null);
      setHostSpinnerName(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Network interruption while spinning. Please check your connection and try again.'
      );
    }
  };

  const handleAnimationEnd = useCallback(() => {
    setIsSpinning(false);
    setAnimationDone(true);
    if (pendingReveal) {
      onSuccessToast('Recipient matched and saved!');
    }
  }, [pendingReveal, onSuccessToast]);

  const completedCount = roster.filter((r) => r.spinStatus === 'completed').length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E6DFD5] pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#57534E]">
            <span>{event?.eventName || 'Christmas Exchange Gift'}</span>
            <span aria-hidden="true">·</span>
            <span>{event?.eventStatus || 'Pending'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {completedCount}/{roster.length} spun
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917]">
            Spin the Wheel
          </h1>
        </div>

        <div className="text-xs sm:text-sm font-medium text-[#1B4332]">
          Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person.
        </div>
      </section>

      {/* Pre-event schedule / paused banner */}
      {event && event.eventStatus !== 'Spin in Progress' && event.eventStatus !== 'Completed' && (
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
              <Clock className="w-4 h-4" />
              <span>Scheduled Draw</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
              Waiting for the organizer to start the spin
            </h2>
            <p className="text-sm text-[#57534E]">
              Registered participants: <span className="font-mono tabular-nums font-semibold text-[#1C1917]">{roster.length}</span>
            </p>
          </div>
          <div className="lg:col-span-6">
            <CountdownTimer spinDate={event.spinDate} spinTime={event.spinTime} />
          </div>
        </div>
      )}

      {event?.isPaused && event.eventStatus === 'Spin in Progress' && (
        <div className="bg-[#C9A227]/15 border border-[#C9A227] rounded-xl p-4 flex items-center gap-3 text-sm text-[#1C1917]">
          <PauseCircle className="w-5 h-5 text-[#9B2226] shrink-0" />
          <span>The organizer has temporarily paused the Spin the Wheel event. Please stand by.</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-4 flex items-start gap-3 text-sm text-[#9B2226]"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">{error}</p>
            <p className="text-xs mt-1 text-[#57534E]">
              If your connection dropped, refresh the page to confirm whether your turn was saved.
            </p>
          </div>
        </div>
      )}

      {/* Main Wheel + Turn Roster Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Current Turn Display */}
          <div className="text-center space-y-1">
            {event?.eventStatus === 'Spin in Progress' && activeSpinnerName ? (
              <>
                <div className="text-xs font-medium text-[#57534E]">
                  {event.spinMode === 'turn_queue' ? 'Current Turn' : 'Ready to Spin'}
                </div>
                <div className="font-display text-2xl font-semibold text-[#1B4332]">
                  {activeSpinnerName}
                </div>
              </>
            ) : (
              <div className="text-sm text-[#57534E]">
                {event?.eventStatus === 'Completed'
                  ? 'All spins have finished for this event.'
                  : 'Participant names are loaded on the wheel.'}
              </div>
            )}
          </div>

          <SpinWheelCanvas
            names={wheelNames}
            targetName={spinTargetName}
            isSpinning={isSpinning}
            canSpin={Boolean(targetGiverUid) && roster.length >= 2}
            spinButtonLabel="SPIN"
            onSpinClick={handleSpinClick}
            onSpinAnimationEnd={handleAnimationEnd}
            disabledReason={disabledReason}
          />

          {/* Live Reveal Output right after wheel lands */}
          {animationDone && pendingReveal && (
            <div className="bg-[#FAF8F5] border border-[#C9A227] rounded-2xl p-6 space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#1B4332]">
                  Your Christmas gift recipient is revealed!
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#9B2226]">
                  {pendingReveal.recipientName}
                </h3>
                <p className="text-xs text-[#57534E]">
                  Secret Codename (identity hidden) · Gift budget: ₱{GIFT_BUDGET_PHP} maximum
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#E6DFD5]">
                <div className="text-xs font-medium text-[#57534E]">Wishlist Ideas</div>
                <ul className="space-y-1.5">
                  {pendingReveal.recipientWishlist.map((item, idx) => (
                    <li key={idx} className="text-sm text-[#1C1917] flex items-start gap-2">
                      <Gift className="w-4 h-4 text-[#C9A227] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                {pendingReveal.recipientWishlistImageUrl && (
                  <div className="pt-2">
                    <div className="text-xs font-medium text-[#57534E] mb-1.5">
                      Gift Reference Picture
                    </div>
                    <img
                      src={pendingReveal.recipientWishlistImageUrl}
                      alt={`${pendingReveal.recipientName}'s gift reference`}
                      referrerPolicy="no-referrer"
                      className="w-40 h-40 rounded-xl object-cover border border-[#E6DFD5] bg-white"
                    />
                  </div>
                )}
              </div>

              {participant && pendingReveal.assignmentId === `${eventId}_${participant.userId}` && (
                <button
                  type="button"
                  onClick={() => onNavigate('reveal')}
                  className="px-5 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-xl hover:bg-[#143326] min-h-[44px]"
                >
                  Open Full Reveal Page
                </button>
              )}
            </div>
          )}

          {/* Already spun banner if visiting /spin again after reload */}
          {!isSpinning && !pendingReveal && assignment?.spinStatus === 'completed' && (
            <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-[#1B4332]">
                  You already completed your spin
                </div>
                <p className="text-sm text-[#1C1917] mt-0.5">
                  Assigned recipient: <span className="font-semibold">{assignment.recipientName}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reveal')}
                className="px-4 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-xl hover:bg-[#143326] min-h-[44px] whitespace-nowrap"
              >
                View Reveal
              </button>
            </div>
          )}
        </div>

        {/* Participant Codenames Pool (NO real names, NO IDs) */}
        <aside className="lg:col-span-5 bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Codenames ({roster.length})
            </h2>
            <span className="text-xs text-[#57534E]">
              {event?.spinMode === 'turn_queue' ? 'Live Turn Order' : 'Open Spin'}
            </span>
          </div>

          {roster.length === 0 ? (
            <p className="text-sm text-[#57534E] py-4">
              No participants have joined yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#E6DFD5]">
              {roster.map((entry) => {
                const isTurn =
                  event?.eventStatus === 'Spin in Progress' &&
                  currentTurnUid === entry.ownerUid;
                const isDone = entry.spinStatus === 'completed';

                return (
                  <li
                    key={entry.participantId}
                    className={`py-3 px-3 rounded-lg flex items-center justify-between gap-3 ${
                      isTurn ? 'bg-[#F3EFEA]' : ''
                    }`}
                  >
                    <span className="text-sm font-medium text-[#1C1917] truncate">
                      {entry.displayName}
                      {myUid === entry.ownerUid ? ' (You)' : ''}
                    </span>

                    <span
                      className={`text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
                        isDone
                          ? 'text-[#1B4332]'
                          : isTurn
                            ? 'text-[#9B2226]'
                            : 'text-[#57534E]'
                      }`}
                    >
                      {isDone ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Spun</span>
                        </>
                      ) : isTurn ? (
                        <span>Current Turn</span>
                      ) : (
                        <span>Waiting</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
