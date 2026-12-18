import React, { useState } from 'react';
import { Eye, EyeOff, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  WishlistPhotoPicker,
  type WishlistPhotoDraft,
} from '../components/WishlistPhotoPicker';
import { mapAuthErrorMessage, useAuth } from '../context/AuthContext';
import {
  CONSTRAINTS,
  GIFT_BUDGET_PHP,
  normalizeAnonymousName,
  normalizeName,
  sanitizeWishlist,
  suggestAnonymousName,
  type AppPage,
  type ExchangeEvent,
} from '../types/exchange';

interface RegisterPageProps {
  event: ExchangeEvent | null;
  onNavigate: (page: AppPage) => void;
  onSuccessToast: (message: string) => void;
}

export function RegisterPage({ event, onNavigate, onSuccessToast }: RegisterPageProps) {
  const {
    firebaseUser,
    participant,
    signUpWithEmail,
    signInWithGoogle,
    completeGoogleRegistration,
  } = useAuth();

  const needsWishlistEnrollment = Boolean(firebaseUser && !participant);
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [anonymousName, setAnonymousName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [wishlistItems, setWishlistItems] = useState<string[]>(['', '']);
  const [photoDraft, setPhotoDraft] = useState<WishlistPhotoDraft>({
    file: null,
    previewUrl: null,
    url: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const registrationClosed =
    event !== null && (event.registrationStatus !== 'open' || event.drawLocked);

  const handleAddItem = () => {
    if (wishlistItems.length >= CONSTRAINTS.WISHLIST_MAX_ITEMS) return;
    setWishlistItems((prev) => [...prev, '']);
  };

  const handleRemoveItem = (index: number) => {
    if (wishlistItems.length <= 1) return;
    setWishlistItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, value: string) => {
    setWishlistItems((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const validateWishlist = (): string[] | null => {
    const cleaned = sanitizeWishlist(wishlistItems);
    if (cleaned.length < 1) {
      setError('Please enter at least one wishlist gift idea.');
      return null;
    }
    return cleaned;
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (registrationClosed) {
      setError('Registration is currently closed for this exchange.');
      return;
    }

    const cleanName = normalizeName(fullName);
    const cleanAnon = normalizeAnonymousName(anonymousName);
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < CONSTRAINTS.FULL_NAME_MIN) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (cleanAnon.length < CONSTRAINTS.ANONYMOUS_NAME_MIN) {
      setError('Please enter a required anonymous name (at least 2 characters).');
      return;
    }
    if (!CONSTRAINTS.EMAIL_REGEX.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your confirmation password.');
      return;
    }

    const cleanedWishlist = validateWishlist();
    if (!cleanedWishlist) return;

    setSubmitting(true);
    try {
      await signUpWithEmail({
        fullName: cleanName,
        anonymousName: cleanAnon,
        email: cleanEmail,
        password,
        wishlist: cleanedWishlist,
        wishlistImageFile: photoDraft.file,
        wishlistImageUrl: photoDraft.url,
      });
      onSuccessToast('Registration complete! Welcome to the Christmas Exchange Gift.');
      onNavigate('dashboard');
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (registrationClosed) {
      setError('Registration is currently closed for this exchange.');
      return;
    }

    const cleanName = normalizeName(fullName);
    const cleanAnon = normalizeAnonymousName(anonymousName);
    if (cleanName.length < CONSTRAINTS.FULL_NAME_MIN) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (cleanAnon.length < CONSTRAINTS.ANONYMOUS_NAME_MIN) {
      setError('Please enter a required anonymous name (at least 2 characters).');
      return;
    }
    const cleanedWishlist = validateWishlist();
    if (!cleanedWishlist) return;

    setSubmitting(true);
    try {
      await completeGoogleRegistration(cleanName, cleanAnon, cleanedWishlist, {
        wishlistImageFile: photoDraft.file,
        wishlistImageUrl: photoDraft.url,
      });
      onSuccessToast('You are enrolled in the Christmas Exchange Gift!');
      onNavigate('dashboard');
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res.isAdmin) {
        onNavigate('admin');
      } else if (!res.needsEnrollment) {
        onNavigate('dashboard');
      }
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            {needsWishlistEnrollment ? 'Complete Your Wishlist' : 'Join the Christmas Exchange'}
          </h1>
          <p className="text-sm text-[#57534E]">
            {needsWishlistEnrollment
              ? `Signed in as ${firebaseUser?.email}. Add your name and gift wishlist to enter the wheel.`
              : 'Create your participant account and submit your gift wishlist.'}
          </p>
        </div>

        <div className="bg-[#F3EFEA] border border-[#E6DFD5] rounded-xl p-4">
          <p className="text-sm font-semibold text-[#1B4332]">
            Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person.
          </p>
          <p className="text-xs text-[#57534E] mt-1">
            List the gifts you would love to receive. Remember, the maximum gift budget is ₱
            {GIFT_BUDGET_PHP}.
          </p>
        </div>

        {registrationClosed && (
          <div className="bg-[#9B2226]/5 border border-[#9B2226]/25 rounded-xl p-4 text-sm text-[#9B2226]">
            Registration is currently closed because the exchange draw is locked or closed by the
            organizer.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-[#9B2226]/10 border border-[#9B2226]/30 rounded-xl p-4 text-sm text-[#9B2226]"
          >
            {error}
          </div>
        )}

        {!needsWishlistEnrollment && (
          <div className="space-y-4">
            <button
              type="button"
              disabled={submitting || registrationClosed}
              onClick={handleGoogleClick}
              className="w-full py-3 px-4 bg-white border border-[#E6DFD5] rounded-xl text-sm font-medium text-[#1C1917] hover:bg-[#F3EFEA] transition-colors min-h-[46px] disabled:opacity-50"
            >
              Continue with Google
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E6DFD5]" />
              <span className="px-3 text-xs text-[#57534E]">or register with email</span>
              <div className="flex-grow border-t border-[#E6DFD5]" />
            </div>
          </div>
        )}

        <form
          onSubmit={needsWishlistEnrollment ? handleGoogleEnrollSubmit : handleEmailRegister}
          className="space-y-5"
        >
          <div>
            <label htmlFor="reg-fullname" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Full Name
            </label>
            <input
              id="reg-fullname"
              type="text"
              required
              maxLength={CONSTRAINTS.FULL_NAME_MAX}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Maria Clara Santos"
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="reg-anon" className="text-sm font-medium text-[#1C1917]">
                Anonymous Name <span className="text-[#9B2226]">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAnonymousName(suggestAnonymousName())}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Suggest codename</span>
              </button>
            </div>
            <input
              id="reg-anon"
              type="text"
              required
              minLength={CONSTRAINTS.ANONYMOUS_NAME_MIN}
              maxLength={CONSTRAINTS.ANONYMOUS_NAME_MAX}
              value={anonymousName}
              onChange={(e) => setAnonymousName(e.target.value)}
              placeholder="e.g. FrostyPine, MidnightElf, CocoaStar"
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
            />
            <p className="text-xs text-[#57534E] mt-1.5">
              Required. Only your anonymous name will appear on the Spin Wheel and on your wishlist
              card so whoever draws you will not know who they are gifting.
            </p>
          </div>

          {!needsWishlistEnrollment && (
            <>
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  maxLength={CONSTRAINTS.EMAIL_MAX}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium text-[#1C1917] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-3.5 pr-11 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-sm font-medium text-[#1C1917] mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full pl-3.5 pr-11 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Wishlist Multi-Item Input */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-medium text-[#1C1917]">
                Your Gift Wishlist (1–{CONSTRAINTS.WISHLIST_MAX_ITEMS} items)
              </label>
              <span className="text-xs text-[#57534E]">Max ₱{GIFT_BUDGET_PHP}</span>
            </div>
            <p className="text-xs text-[#57534E]">
              List the gifts you would love to receive. Remember, the maximum gift budget is ₱
              {GIFT_BUDGET_PHP}. Examples: Coffee tumbler, Chocolate, Notebook, Personal care items.
            </p>

            <div className="space-y-2.5">
              {wishlistItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={CONSTRAINTS.WISHLIST_ITEM_MAX_LEN}
                    value={item}
                    onChange={(e) => handleItemChange(idx, e.target.value)}
                    placeholder={
                      idx === 0
                        ? 'e.g. Coffee tumbler'
                        : idx === 1
                          ? 'e.g. Dark chocolate or notebook'
                          : 'Add another gift idea'
                    }
                    className="flex-1 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[44px]"
                  />
                  {wishlistItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      aria-label="Remove wishlist item"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[#E6DFD5] text-[#57534E] hover:text-[#9B2226] hover:bg-[#FAF8F5]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {wishlistItems.length < CONSTRAINTS.WISHLIST_MAX_ITEMS && (
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] hover:underline py-1.5 min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>Add another gift idea</span>
              </button>
            )}

            <WishlistPhotoPicker
              value={photoDraft}
              onChange={setPhotoDraft}
              disabled={submitting || registrationClosed}
            />
          </div>

          <button
            type="submit"
            disabled={submitting || registrationClosed}
            className="w-full py-3.5 px-6 bg-[#9B2226] text-white text-sm font-semibold rounded-xl hover:bg-[#7D1A1E] transition-colors min-h-[48px] disabled:opacity-50"
          >
            {submitting
              ? 'Registering...'
              : needsWishlistEnrollment
                ? 'Complete Registration'
                : 'Register for Exchange'}
          </button>
        </form>

        {!needsWishlistEnrollment && (
          <p className="text-center text-sm text-[#57534E]">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-[#1B4332] hover:underline"
            >
              Log in
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
