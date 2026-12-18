import React, { useState } from 'react';
import { ArrowLeft, Gift, Sparkles } from 'lucide-react';
import { GIFT_BUDGET_PHP, type AppPage, type AssignmentRecord } from '../types/exchange';

interface RecipientRevealPageProps {
  assignment: AssignmentRecord | null;
  onNavigate: (page: AppPage) => void;
}

export function RecipientRevealPage({ assignment, onNavigate }: RecipientRevealPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const isRevealed =
    assignment?.spinStatus === 'completed' && Boolean(assignment.recipientName);

  if (!isRevealed || !assignment) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 text-center space-y-4">
          <Sparkles className="w-10 h-10 text-[#C9A227] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
            Your Recipient Has Not Been Revealed Yet
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            Once the Spin the Wheel event is active and you complete your spin, your assigned
            Christmas gift recipient and their wishlist will appear here.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('spin')}
              className="px-5 py-3 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] min-h-[46px]"
            >
              Go to Spin the Wheel
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-3 bg-white border border-[#E6DFD5] text-sm font-medium rounded-xl hover:bg-[#F3EFEA] min-h-[46px]"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </button>

      <div className="bg-white border border-[#C9A227] rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-10 text-center space-y-5 border-b border-[#E6DFD5] bg-[#FAF8F5]">
          <div className="w-28 h-28 mx-auto rounded-2xl overflow-hidden border border-[#E6DFD5] bg-[#F3EFEA]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/festive_gift_emblem_1797593498258.jpg"
                alt="Festive Nordic gift emblem with pine branch and brass star"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Gift className="w-10 h-10 text-[#1B4332]" />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#1B4332]">
              Your Christmas gift recipient is revealed!
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#9B2226]">
              {assignment.recipientName}
            </h1>
            <p className="text-xs font-medium text-[#57534E]">
              Secret Codename · Their real identity remains anonymous
            </p>
            <p className="text-sm font-medium text-[#1C1917]">
              Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              {assignment.recipientName}&apos;s Wishlist
            </h2>
            <p className="text-xs text-[#57534E]">
              This wishlist is a suggestion of what they would love to receive within the ₱
              {GIFT_BUDGET_PHP} limit. It does not guarantee the exact item will be purchased.
            </p>
          </div>

          <ul className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
            {(assignment.recipientWishlist || []).map((item, idx) => (
              <li key={idx} className="py-3 flex items-start gap-3 text-sm text-[#1C1917]">
                <Gift className="w-4 h-4 text-[#C9A227] mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {assignment.recipientWishlistImageUrl && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#57534E]">
                Gift Reference Picture
              </div>
              <div className="rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] p-2 inline-block">
                <img
                  src={assignment.recipientWishlistImageUrl}
                  alt={`${assignment.recipientName}'s wishlist gift reference`}
                  referrerPolicy="no-referrer"
                  className="max-h-72 w-auto rounded-lg object-contain"
                />
              </div>
            </div>
          )}

          <p className="text-xs text-[#57534E] text-center">
            Write this secret codename on your gift tag—keep the exchange a surprise!
          </p>
        </div>
      </div>
    </div>
  );
}
