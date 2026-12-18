import React, { useState } from 'react';
import { Calendar, Gift, Users } from 'lucide-react';
import { CountdownTimer } from '../components/CountdownTimer';
import { GIFT_BUDGET_PHP, type AppPage, type ExchangeEvent } from '../types/exchange';

interface WelcomePageProps {
  event: ExchangeEvent | null;
  eventLoading: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  onNavigate: (page: AppPage) => void;
}

export function WelcomePage({
  event,
  eventLoading,
  isSignedIn,
  isAdmin,
  onNavigate,
}: WelcomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const scheduleLabel =
    event?.spinDate && event.spinTime
      ? `${event.spinDate} at ${event.spinTime}`
      : event?.spinDate
        ? event.spinDate
        : 'Schedule to be announced';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#57534E]">
            <span className="font-medium text-[#1B4332]">
              {event?.eventName || 'Kris Kringle Exchange 2026'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{eventLoading ? 'Loading status...' : event?.eventStatus || 'Registration Open'}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#1C1917] tracking-tight leading-[1.12]">
            Share thoughtful gifts, discover your match on the wheel.
          </h1>

          <p className="text-base text-[#57534E] leading-relaxed max-w-xl">
            Register once with your wishlist, join our festive group draw, and privately reveal who
            you will surprise this Christmas.
          </p>

          <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-4">
            <p className="text-sm font-semibold text-[#1B4332]">
              Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person.
            </p>
            <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
              Wishlists serve as helpful gift ideas within the ₱{GIFT_BUDGET_PHP} limit and do not
              guarantee an exact item.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => onNavigate(isAdmin ? 'admin' : 'dashboard')}
                className="px-6 py-3.5 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] transition-colors min-h-[48px] whitespace-nowrap"
              >
                {isAdmin ? 'Open Admin Dashboard' : 'Go to My Dashboard'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="px-6 py-3.5 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] transition-colors min-h-[48px] whitespace-nowrap"
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="px-6 py-3.5 bg-white text-[#1C1917] border border-[#E6DFD5] text-sm font-medium rounded-xl hover:bg-[#F3EFEA] transition-colors min-h-[48px] whitespace-nowrap"
                >
                  Already have an account? Log in
                </button>
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[260px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-[#E6DFD5] bg-[#F3EFEA]">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hero_nordic_exchange_1797593499134.jpg"
                alt="Wrapped forest green and ivory Christmas gift boxes tied with antique gold ribbon"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3EFEA] to-[#E6DFD5]">
                <Gift className="w-12 h-12 text-[#1B4332] mb-3" />
                <p className="font-serif text-lg text-[#1C1917]">
                  Kris Kringle Christmas Exchange
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Event Snapshot & Countdown */}
      <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
              Event Schedule &amp; Live Status
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-start gap-3">
                <Users className="w-5 h-5 text-[#1B4332] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#57534E]">Registered Participants</div>
                  <div className="font-mono tabular-nums text-lg font-semibold text-[#1C1917]">
                    {event?.participantCount ?? 0}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-[#9B2226] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#57534E]">Spin Schedule</div>
                  <div className="text-sm font-medium text-[#1C1917]">{scheduleLabel}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            {event?.spinDate ? (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#57534E]">Countdown to Spin Event</div>
                <CountdownTimer spinDate={event.spinDate} spinTime={event.spinTime} />
              </div>
            ) : (
              <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-5">
                <p className="text-sm font-medium text-[#1C1917]">
                  {event
                    ? `Current Status: ${event.eventStatus}`
                    : 'Registration Open — Join now and wait for the Spin the Wheel draw'}
                </p>
                <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                  Once the organizer announces the spin date and time, a live countdown will appear
                  here.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Editorial 3-Step Guide */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-2">
          <div className="font-mono text-xs font-semibold text-[#9B2226]">01. Register</div>
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Submit Your Wishlist
          </h3>
          <p className="text-sm text-[#57534E] leading-relaxed">
            Create your account and list a few gift ideas within our ₱{GIFT_BUDGET_PHP} budget.
          </p>
        </div>

        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-2">
          <div className="font-mono text-xs font-semibold text-[#1B4332]">02. Spin</div>
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Spin the Festive Wheel
          </h3>
          <p className="text-sm text-[#57534E] leading-relaxed">
            When the draw goes live, take your turn on the wheel backed by fair server-side
            matching.
          </p>
        </div>

        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-2">
          <div className="font-mono text-xs font-semibold text-[#C9A227]">03. Surprise</div>
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Private Recipient Reveal
          </h3>
          <p className="text-sm text-[#57534E] leading-relaxed">
            Only you see who you are gifting and their wishlist. Keep your recipient a secret until
            gift day!
          </p>
        </div>
      </section>
    </div>
  );
}
