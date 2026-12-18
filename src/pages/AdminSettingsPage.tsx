import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  adminGrantAdminRole,
  adminRevokeAdminRole,
  adminUpdateEventSettings,
  subscribeAdminRecords,
  type AdminAccountRecord,
} from '../services/exchangeService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CONSTRAINTS,
  DEFAULT_EVENT_ID,
  GIFT_BUDGET_PHP,
  type AppPage,
  type EventStatus,
  type ExchangeEvent,
  type ParticipantRecord,
  type RegistrationStatus,
  type SpinMode,
} from '../types/exchange';

interface AdminSettingsPageProps {
  event: ExchangeEvent | null;
  participants: ParticipantRecord[];
  currentAdminUid: string;
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

const PRE_DRAW_STATUSES: EventStatus[] = [
  'Registration Open',
  'Registration Closed',
  'Scheduled',
];

const ALL_STATUSES: EventStatus[] = [
  'Registration Open',
  'Registration Closed',
  'Scheduled',
  'Spin in Progress',
  'Completed',
];

export function AdminSettingsPage({
  event,
  participants,
  currentAdminUid,
  onNavigate,
  onSuccessToast,
}: AdminSettingsPageProps) {
  const [eventName, setEventName] = useState(event?.eventName || 'Kris Kringle Exchange 2026');
  const [spinDate, setSpinDate] = useState(event?.spinDate || '');
  const [spinTime, setSpinTime] = useState(event?.spinTime || '');
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus>(
    event?.registrationStatus || 'open'
  );
  const [eventStatus, setEventStatus] = useState<EventStatus>(
    event?.eventStatus || 'Registration Open'
  );
  const [spinMode, setSpinMode] = useState<SpinMode>(event?.spinMode || 'turn_queue');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [adminRecords, setAdminRecords] = useState<AdminAccountRecord[]>([]);
  const [selectedParticipantUid, setSelectedParticipantUid] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  useEffect(() => {
    return subscribeAdminRecords(setAdminRecords);
  }, []);

  useEffect(() => {
    if (event) {
      setEventName(event.eventName);
      setSpinDate(event.spinDate);
      setSpinTime(event.spinTime);
      setRegistrationStatus(event.registrationStatus);
      setEventStatus(event.eventStatus);
      setSpinMode(event.spinMode);
    }
  }, [event]);

  const adminUidSet = useMemo(() => new Set(adminRecords.map((a) => a.uid)), [adminRecords]);

  const promotableParticipants = useMemo(
    () =>
      participants.filter(
        (p) =>
          p.userId !== currentAdminUid &&
          p.email.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL &&
          !adminUidSet.has(p.userId)
      ),
    [participants, currentAdminUid, adminUidSet]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setError(null);

    if (eventName.trim().length < CONSTRAINTS.EVENT_NAME_MIN) {
      setError('Event name must be at least 2 characters.');
      return;
    }

    if (!event.drawLocked && eventStatus === 'Spin in Progress') {
      setError(
        'Please use "Generate Assignments & Start Spin" on the Admin Dashboard to start the draw safely.'
      );
      return;
    }

    setSaving(true);
    try {
      await adminUpdateEventSettings(event.eventId || DEFAULT_EVENT_ID, {
        eventName,
        spinDate,
        spinTime,
        registrationStatus: event.drawLocked ? 'closed' : registrationStatus,
        eventStatus,
        spinMode,
      });
      onSuccessToast('Event settings and schedule saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePromoteAdmin = async () => {
    const target = promotableParticipants.find((p) => p.userId === selectedParticipantUid);
    if (!target) return;
    setAdminBusy(true);
    setError(null);
    try {
      await adminGrantAdminRole(target.userId, target.email);
      setSelectedParticipantUid('');
      onSuccessToast(`${target.fullName} now has Admin access.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grant admin access.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRevokeAdmin = async (record: AdminAccountRecord) => {
    setAdminBusy(true);
    setError(null);
    try {
      await adminRevokeAdminRole(record.uid);
      onSuccessToast(`Admin access revoked for ${record.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke admin access.');
    } finally {
      setAdminBusy(false);
    }
  };

  if (!event) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12 text-center">
        <p className="text-sm text-[#57534E] mb-4">
          Initialize the event from the Admin Dashboard first.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="px-5 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-xl"
        >
          Go to Admin Dashboard
        </button>
      </div>
    );
  }

  const statusOptions = event.drawLocked ? ALL_STATUSES : PRE_DRAW_STATUSES;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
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
          Event Settings &amp; Schedule
        </h1>
      </div>

      <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-4 text-sm text-[#1B4332] font-medium">
        Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person. (Strictly enforced across
        the event)
      </div>

      {error && (
        <div className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-4 text-sm text-[#9B2226]">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5"
      >
        <div>
          <label htmlFor="evt-name" className="block text-sm font-medium text-[#1C1917] mb-1.5">
            Event Name
          </label>
          <input
            id="evt-name"
            type="text"
            required
            maxLength={CONSTRAINTS.EVENT_NAME_MAX}
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="evt-date" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Spin Date
            </label>
            <input
              id="evt-date"
              type="date"
              value={spinDate}
              onChange={(e) => setSpinDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm font-mono min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="evt-time" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Spin Time
            </label>
            <input
              id="evt-time"
              type="time"
              value={spinTime}
              onChange={(e) => setSpinTime(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm font-mono min-h-[44px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="evt-status" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Event Status
            </label>
            <select
              id="evt-status"
              value={eventStatus}
              onChange={(e) => setEventStatus(e.target.value as EventStatus)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
            >
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="evt-reg" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Registration Access
            </label>
            <select
              id="evt-reg"
              disabled={event.drawLocked}
              value={event.drawLocked ? 'closed' : registrationStatus}
              onChange={(e) => setRegistrationStatus(e.target.value as RegistrationStatus)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px] disabled:opacity-60"
            >
              <option value="open">Open for Registration</option>
              <option value="closed">Registration Closed</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="evt-mode" className="block text-sm font-medium text-[#1C1917] mb-1.5">
            Spin Turn Mode
          </label>
          <select
            id="evt-mode"
            value={spinMode}
            onChange={(e) => setSpinMode(e.target.value as SpinMode)}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
          >
            <option value="turn_queue">
              Live Turn Queue (participants spin one-by-one in random order)
            </option>
            <option value="self_service">
              Individual Spin Access (all participants can spin from their own devices anytime)
            </option>
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto px-6 py-3 bg-[#1B4332] text-white text-sm font-semibold rounded-xl hover:bg-[#143326] min-h-[46px]"
        >
          {saving ? 'Saving...' : 'Save Event Settings'}
        </button>
      </form>

      {/* Admin Accounts Management */}
      <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#1B4332] mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Organizer &amp; Admin Accounts
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Only approved admins can manage schedules, start the draw, or view all assignments.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
          <div className="py-3 flex items-center justify-between text-sm">
            <div>
              <div className="font-medium text-[#1C1917]">{BOOTSTRAPPED_ADMIN_EMAIL}</div>
              <div className="text-xs text-[#57534E]">Primary Organizer (Verified)</div>
            </div>
            <span className="text-xs font-medium text-[#1B4332]">Primary</span>
          </div>

          {adminRecords.map((rec) => (
            <div key={rec.uid} className="py-3 flex items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-medium text-[#1C1917]">{rec.email}</div>
                <div className="text-xs text-[#57534E]">Delegated Admin</div>
              </div>
              {rec.uid !== currentAdminUid && (
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => handleRevokeAdmin(rec)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E6DFD5] rounded-lg text-xs font-medium text-[#9B2226] hover:bg-[#FAF8F5] min-h-[36px]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {promotableParticipants.length > 0 && (
          <div className="space-y-2">
            <label htmlFor="promote-admin" className="block text-xs font-medium text-[#57534E]">
              Promote a Registered Account to Co-Admin
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                id="promote-admin"
                value={selectedParticipantUid}
                onChange={(e) => setSelectedParticipantUid(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm min-h-[44px]"
              >
                <option value="">Select a registered user...</option>
                {promotableParticipants.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {p.fullName} ({p.email})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedParticipantUid || adminBusy}
                onClick={handlePromoteAdmin}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-xl hover:bg-[#143326] disabled:opacity-50 min-h-[44px]"
              >
                <UserPlus className="w-4 h-4" />
                <span>Grant Admin</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
