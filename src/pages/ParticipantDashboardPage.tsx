import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Gift,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CountdownTimer } from '../components/CountdownTimer';
import {
  WishlistPhotoPicker,
  type WishlistPhotoDraft,
} from '../components/WishlistPhotoPicker';
import { mapAuthErrorMessage, useAuth } from '../context/AuthContext';
import { updateMyWishlist, uploadWishlistImage } from '../services/exchangeService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CONSTRAINTS,
  DEFAULT_EVENT_ID,
  GIFT_BUDGET_PHP,
  normalizeAnonymousName,
  sanitizeWishlist,
  suggestAnonymousName,
  type AppPage,
  type AssignmentRecord,
  type ExchangeEvent,
  type ParticipantRecord,
  type UserProfile,
} from '../types/exchange';

interface ParticipantDashboardPageProps {
  userProfile: UserProfile | null;
  participant: ParticipantRecord | null;
  event: ExchangeEvent | null;
  assignment: AssignmentRecord | null;
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

export function ParticipantDashboardPage({
  userProfile,
  participant,
  event,
  assignment,
  onNavigate,
  onSuccessToast,
}: ParticipantDashboardPageProps) {
  const { firebaseUser, resendVerificationEmail, reloadAuthUser, signInWithGoogle } = useAuth();
  const [editingWishlist, setEditingWishlist] = useState(false);
  const [draftName, setDraftName] = useState(participant?.fullName || '');
  const [draftAnonymousName, setDraftAnonymousName] = useState(participant?.anonymousName || '');
  const [draftItems, setDraftItems] = useState<string[]>(participant?.wishlist || ['']);
  const [draftPhoto, setDraftPhoto] = useState<WishlistPhotoDraft>({
    file: null,
    previewUrl: null,
    url: participant?.wishlistImageUrl || null,
  });
  const [saving, setSaving] = useState(false);
  const [verifyingBusy, setVerifyingBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isUnverifiedAdminEmail =
    firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
    !firebaseUser.emailVerified;

  const handleSendVerify = async () => {
    setVerifyingBusy(true);
    setError(null);
    try {
      await resendVerificationEmail();
      onSuccessToast(`Verification link sent to ${firebaseUser?.email}. Check your inbox!`);
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setVerifyingBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifyingBusy(true);
    setError(null);
    try {
      const unlocked = await reloadAuthUser();
      if (unlocked) {
        onSuccessToast('Organizer Admin access unlocked!');
        onNavigate('admin');
      } else {
        setError('Email is not verified yet. Click the link in your inbox or use Google Sign-In.');
      }
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setVerifyingBusy(false);
    }
  };

  const handleUnlockWithGoogle = async () => {
    setVerifyingBusy(true);
    setError(null);
    try {
      const res = await signInWithGoogle();
      if (res.isAdmin) {
        onSuccessToast('Organizer Admin access unlocked!');
        onNavigate('admin');
      }
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setVerifyingBusy(false);
    }
  };

  const organizerUnlockBanner = isUnverifiedAdminEmail ? (
    <div className="bg-white border border-[#1B4332]/40 rounded-2xl p-5 sm:p-6 space-y-3">
      <div className="flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#1B4332] mt-0.5 shrink-0" />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            Unlock Organizer Admin Access
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E]">
            You signed in with <strong>{firebaseUser?.email}</strong> using Email/Password, which
            needs verification before Organizer Admin tools can be unlocked.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-3 text-xs text-[#9B2226]">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={verifyingBusy}
          onClick={handleUnlockWithGoogle}
          className="px-4 py-2 bg-[#1B4332] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#143326] min-h-[40px]"
        >
          Sign in with Google (Instant Admin)
        </button>
        <button
          type="button"
          disabled={verifyingBusy}
          onClick={handleSendVerify}
          className="px-4 py-2 bg-[#FAF8F5] border border-[#E6DFD5] text-xs sm:text-sm font-medium rounded-xl hover:bg-[#F3EFEA] min-h-[40px]"
        >
          Send Verification Email
        </button>
        <button
          type="button"
          disabled={verifyingBusy}
          onClick={handleRefreshVerification}
          className="px-4 py-2 bg-[#FAF8F5] border border-[#E6DFD5] text-xs sm:text-sm font-medium rounded-xl hover:bg-[#F3EFEA] min-h-[40px]"
        >
          I&apos;ve Verified — Refresh
        </button>
      </div>
    </div>
  ) : null;

  useEffect(() => {
    if (participant && !editingWishlist) {
      setDraftName(participant.fullName);
      setDraftAnonymousName(participant.anonymousName || '');
      setDraftItems(participant.wishlist.length > 0 ? participant.wishlist : ['']);
      setDraftPhoto({
        file: null,
        previewUrl: null,
        url: participant.wishlistImageUrl || null,
      });
    }
  }, [participant, editingWishlist]);

  if (!participant) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {organizerUnlockBanner}
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
            Complete Your Exchange Registration
          </h1>
          <p className="text-sm text-[#57534E] max-w-md mx-auto">
            Your account is active, and you just need to submit your gift wishlist to join the
            Christmas Exchange Gift pool.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="px-6 py-3 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] transition-colors min-h-[46px]"
          >
            Add Wishlist &amp; Join
          </button>
        </div>
      </div>
    );
  }

  const displayName = participant.fullName || userProfile?.fullName || 'Participant';
  const hasRevealed =
    assignment?.spinStatus === 'completed' && Boolean(assignment.recipientName);
  const canEditWishlist = !event?.drawLocked;
  const scheduleLabel =
    event?.spinDate && event.spinTime
      ? `${event.spinDate} at ${event.spinTime}`
      : event?.spinDate
        ? event.spinDate
        : 'Not announced yet';

  const handleSaveWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanAnon = normalizeAnonymousName(draftAnonymousName);
    if (cleanAnon.length < CONSTRAINTS.ANONYMOUS_NAME_MIN) {
      setError('Anonymous Name must be at least 2 characters.');
      return;
    }
    const cleaned = sanitizeWishlist(draftItems);
    if (cleaned.length < 1) {
      setError('Please keep at least one wishlist item.');
      return;
    }
    setSaving(true);
    try {
      let resolvedImageUrl: string | null = draftPhoto.url;
      if (draftPhoto.file) {
        resolvedImageUrl = await uploadWishlistImage(draftPhoto.file);
      }
      await updateMyWishlist(
        event?.eventId || DEFAULT_EVENT_ID,
        participant.userId,
        draftName,
        cleanAnon,
        cleaned,
        resolvedImageUrl
      );
      setEditingWishlist(false);
      onSuccessToast('Your profile and wishlist have been updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update wishlist.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {organizerUnlockBanner}
      {/* Greeting Header */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#57534E]">
          <span>{event?.eventName || 'Christmas Exchange Gift'}</span>
          <span aria-hidden="true">·</span>
          <span>Event Status: {event?.eventStatus || 'Registration Open'}</span>
          <span aria-hidden="true">·</span>
          <span>
            Registration:{' '}
            {participant.registrationStatus === 'approved' ? 'Approved' : 'Deactivated'}
          </span>
          {participant.anonymousName && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Your Secret Codename:{' '}
                <strong className="text-[#1B4332]">{participant.anonymousName}</strong>
              </span>
            </>
          )}
        </div>
        <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917]">
          Welcome, {displayName}
        </h1>
      </section>

      {!participant.anonymousName && canEditWishlist && (
        <div className="bg-[#C9A227]/15 border border-[#C9A227] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#1C1917]">
          <span>
            Add your required <strong>Anonymous Name</strong> so your real identity stays hidden on
            the wheel and when someone draws your wishlist.
          </span>
          <button
            type="button"
            onClick={() => setEditingWishlist(true)}
            className="px-4 py-2 bg-[#1B4332] text-white text-xs font-semibold rounded-xl hover:bg-[#143326] whitespace-nowrap min-h-[38px]"
          >
            Set Anonymous Name
          </button>
        </div>
      )}

      {/* Budget Rule */}
      <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#1B4332]">
            Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person.
          </p>
          <p className="text-xs text-[#57534E] mt-0.5">
            Wishlists are gift suggestions within ₱{GIFT_BUDGET_PHP} and do not guarantee an exact
            item.
          </p>
        </div>
        {event?.eventStatus === 'Spin in Progress' && !hasRevealed && (
          <button
            type="button"
            onClick={() => onNavigate('spin')}
            className="px-5 py-2.5 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] transition-colors whitespace-nowrap min-h-[44px]"
          >
            Go to Spin the Wheel
          </button>
        )}
      </div>

      {/* Reveal / Pre-Spin Status Card */}
      {hasRevealed && assignment ? (
        <section className="bg-white border border-[#C9A227] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Spin Completed</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                Your Christmas gift recipient is revealed!
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reveal')}
              className="px-4 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-xl hover:bg-[#143326] transition-colors min-h-[44px] whitespace-nowrap"
            >
              View Reveal Card
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#E6DFD5]">
            <div className="space-y-1">
              <div className="text-xs text-[#57534E]">
                Assigned Gift Recipient (Secret Codename)
              </div>
              <div className="font-display text-2xl font-semibold text-[#9B2226]">
                {assignment.recipientName}
              </div>
              <p className="text-xs text-[#57534E] pt-1">
                Their real identity stays anonymous · Gift budget: ₱{GIFT_BUDGET_PHP} maximum
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-[#57534E]">Recipient&apos;s Wishlist Suggestions</div>
              <ul className="space-y-1.5">
                {(assignment.recipientWishlist || []).map((item, idx) => (
                  <li
                    key={idx}
                    className="text-sm text-[#1C1917] flex items-start gap-2"
                  >
                    <Gift className="w-4 h-4 text-[#C9A227] mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {assignment.recipientWishlistImageUrl && (
                <div className="pt-2">
                  <div className="text-xs text-[#57534E] mb-1.5">Gift Reference Picture</div>
                  <img
                    src={assignment.recipientWishlistImageUrl}
                    alt={`${assignment.recipientName}'s gift reference`}
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 rounded-xl object-cover border border-[#E6DFD5] bg-[#FAF8F5]"
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1B4332]">
              You&apos;re officially part of the Christmas Exchange Gift!
            </h2>
            <p className="text-base text-[#57534E]">
              Get ready to discover who you&apos;ll be giving a gift to.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E6DFD5] items-center">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-sm text-[#1C1917]">
                <Calendar className="w-4 h-4 text-[#9B2226]" />
                <span>
                  <span className="text-[#57534E]">Spin Schedule: </span>
                  <span className="font-medium">{scheduleLabel}</span>
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-[#1C1917]">
                <Clock className="w-4 h-4 text-[#1B4332]" />
                <span>
                  <span className="text-[#57534E]">Registered Participants: </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {event?.participantCount ?? 1}
                  </span>
                </span>
              </div>
            </div>

            <div>
              {event?.spinDate ? (
                <CountdownTimer spinDate={event.spinDate} spinTime={event.spinTime} />
              ) : (
                <p className="text-sm text-[#57534E]">
                  The organizer will announce the exact Spin the Wheel schedule soon.
                </p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('spin')}
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#1B4332] text-white text-sm font-semibold rounded-xl hover:bg-[#143326] transition-colors min-h-[46px]"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {event?.eventStatus === 'Spin in Progress'
                  ? 'Enter Spin the Wheel'
                  : 'View Spin Room & Roster'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* My Wishlist Section */}
      <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">My Wishlist</h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              {canEditWishlist
                ? 'You can update your wishlist until the draw begins.'
                : 'Wishlists are locked while the draw is in progress or completed.'}
            </p>
          </div>
          {canEditWishlist && !editingWishlist && (
            <button
              type="button"
              onClick={() => setEditingWishlist(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E6DFD5] rounded-xl text-xs font-medium text-[#1C1917] hover:bg-[#F3EFEA] min-h-[40px]"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Wishlist</span>
            </button>
          )}
        </div>

        {error && (
          <div className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-3 text-sm text-[#9B2226]">
            {error}
          </div>
        )}

        {editingWishlist ? (
          <form onSubmit={handleSaveWishlist} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <div>
                <label htmlFor="dash-name" className="block text-sm font-medium text-[#1C1917] mb-1">
                  Full Name (Private to Admin)
                </label>
                <input
                  id="dash-name"
                  type="text"
                  required
                  maxLength={CONSTRAINTS.FULL_NAME_MAX}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="dash-anon" className="text-sm font-medium text-[#1C1917]">
                    Anonymous Name
                  </label>
                  <button
                    type="button"
                    onClick={() => setDraftAnonymousName(suggestAnonymousName())}
                    className="text-xs font-medium text-[#1B4332] hover:underline"
                  >
                    Suggest
                  </button>
                </div>
                <input
                  id="dash-anon"
                  type="text"
                  required
                  minLength={CONSTRAINTS.ANONYMOUS_NAME_MIN}
                  maxLength={CONSTRAINTS.ANONYMOUS_NAME_MAX}
                  value={draftAnonymousName}
                  onChange={(e) => setDraftAnonymousName(e.target.value)}
                  placeholder="e.g. FrostyPine"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {draftItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 max-w-md">
                  <input
                    type="text"
                    maxLength={CONSTRAINTS.WISHLIST_ITEM_MAX_LEN}
                    value={item}
                    onChange={(e) =>
                      setDraftItems((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    className="flex-1 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
                  />
                  {draftItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove item"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center border border-[#E6DFD5] rounded-xl text-[#57534E] hover:text-[#9B2226]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              {draftItems.length < CONSTRAINTS.WISHLIST_MAX_ITEMS && (
                <button
                  type="button"
                  onClick={() => setDraftItems((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] hover:underline py-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add wishlist item</span>
                </button>
              )}
            </div>

            <div className="max-w-2xl">
              <WishlistPhotoPicker
                value={draftPhoto}
                onChange={setDraftPhoto}
                disabled={saving}
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-[#1B4332] text-white text-sm font-semibold rounded-xl hover:bg-[#143326] min-h-[44px]"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingWishlist(false);
                  setError(null);
                }}
                className="px-4 py-2.5 border border-[#E6DFD5] text-sm font-medium rounded-xl hover:bg-[#F3EFEA] min-h-[44px]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <ul className="divide-y divide-[#E6DFD5]">
              {participant.wishlist.map((item, idx) => (
                <li key={idx} className="py-2.5 text-sm text-[#1C1917] flex items-center gap-3">
                  <span className="font-mono text-xs text-[#57534E] w-5">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {participant.wishlistImageUrl && (
              <div className="pt-2 border-t border-[#E6DFD5]">
                <div className="text-xs font-medium text-[#57534E] mb-2">
                  Wishlist Reference Picture
                </div>
                <img
                  src={participant.wishlistImageUrl}
                  alt="Your wishlist gift reference"
                  referrerPolicy="no-referrer"
                  className="w-36 h-36 rounded-xl object-cover border border-[#E6DFD5] bg-[#FAF8F5]"
                />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
