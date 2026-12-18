import React from 'react';
import { Gift, LayoutDashboard, LogOut, Settings, ShieldCheck, Sparkles, Users } from 'lucide-react';
import type { AppPage } from '../types/exchange';

interface NavbarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  hasParticipant: boolean;
  hasRevealedRecipient: boolean;
  onLogout: () => void;
}

export function Navbar({
  currentPage,
  onNavigate,
  isSignedIn,
  isAdmin,
  hasParticipant,
  hasRevealedRecipient,
  onLogout,
}: NavbarProps) {
  const desktopLinks: Array<{ page: AppPage; label: string }> = !isSignedIn
    ? [
        { page: 'welcome', label: 'Home' },
        { page: 'register', label: 'Register' },
        { page: 'login', label: 'Log in' },
      ]
    : isAdmin
      ? [
          { page: 'admin', label: 'Admin' },
          { page: 'admin-participants', label: 'Participants' },
          { page: 'admin-settings', label: 'Schedule' },
          { page: 'admin-assignments', label: 'Assignments' },
          { page: 'spin', label: 'Spin Wheel' },
        ]
      : [
          { page: 'dashboard', label: 'Dashboard' },
          { page: 'spin', label: 'Spin Wheel' },
          ...(hasRevealedRecipient ? [{ page: 'reveal' as AppPage, label: 'My Reveal' }] : []),
        ];

  const mobileTabs: Array<{ page: AppPage; label: string; icon: React.ReactNode }> = !isSignedIn
    ? [
        { page: 'welcome', label: 'Home', icon: <Gift className="w-5 h-5" /> },
        { page: 'register', label: 'Register', icon: <Sparkles className="w-5 h-5" /> },
        { page: 'login', label: 'Log in', icon: <LayoutDashboard className="w-5 h-5" /> },
      ]
    : isAdmin
      ? [
          { page: 'admin', label: 'Overview', icon: <ShieldCheck className="w-5 h-5" /> },
          { page: 'admin-participants', label: 'Roster', icon: <Users className="w-5 h-5" /> },
          { page: 'spin', label: 'Wheel', icon: <Sparkles className="w-5 h-5" /> },
          { page: 'admin-settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
        ]
      : [
          { page: 'dashboard', label: 'Home', icon: <LayoutDashboard className="w-5 h-5" /> },
          { page: 'spin', label: 'Spin', icon: <Sparkles className="w-5 h-5" /> },
          ...(hasRevealedRecipient
            ? [{ page: 'reveal' as AppPage, label: 'Reveal', icon: <Gift className="w-5 h-5" /> }]
            : []),
        ];

  return (
    <>
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E6DFD5]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate(isSignedIn ? (isAdmin ? 'admin' : 'dashboard') : 'welcome')}
            className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#1B4332] whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] rounded"
          >
            Kris Kringle Wheel
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]">
            {desktopLinks.map((link) => {
              const active = currentPage === link.page;
              return (
                <button
                  key={link.page}
                  type="button"
                  onClick={() => onNavigate(link.page)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors min-h-[40px] ${
                    active
                      ? 'text-[#1B4332] border-[#9B2226] font-semibold'
                      : 'border-transparent hover:text-[#1C1917] hover:border-[#E6DFD5]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
            {isSignedIn && isAdmin && hasParticipant && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors min-h-[40px] ${
                  currentPage === 'dashboard' || currentPage === 'reveal'
                    ? 'text-[#1B4332] border-[#9B2226] font-semibold'
                    : 'border-transparent hover:text-[#1C1917] hover:border-[#E6DFD5]'
                }`}
              >
                My Gift
              </button>
            )}
          </nav>

          <div className="flex items-center shrink-0">
            {isSignedIn ? (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white border border-[#E6DFD5] rounded-lg hover:bg-[#F3EFEA] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <LogOut className="w-4 h-4 text-[#57534E]" />
                <span>Log out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate(currentPage === 'register' ? 'login' : 'register')}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#9B2226] rounded-lg hover:bg-[#7D1A1E] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {currentPage === 'register' ? 'Log in' : 'Join Exchange'}
              </button>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#FAF8F5]/95 backdrop-blur-md border-t border-[#E6DFD5] px-2 flex items-center justify-around"
      >
        {mobileTabs.map((tab) => {
          const active = currentPage === tab.page;
          return (
            <button
              key={tab.page}
              type="button"
              onClick={() => onNavigate(tab.page)}
              className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 rounded-lg transition-colors ${
                active ? 'text-[#9B2226] font-semibold' : 'text-[#57534E]'
              }`}
            >
              {tab.icon}
              <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
