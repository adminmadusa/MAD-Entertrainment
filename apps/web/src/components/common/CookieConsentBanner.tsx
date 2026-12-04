'use client';

import React from 'react';
import Link from 'next/link';

import { useBottomInset } from '@/components/layout/use-bottom-inset';
import { useCookieConsent } from '@/providers/CookieConsentProvider';
import { Button } from '@mad/ui';

import { CookiePreferencesModal } from './CookiePreferencesModal';

export function CookieConsentBanner() {
  const { isBannerVisible, acceptAll, rejectNonEssential, openPreferences } = useCookieConsent();

  const bannerRef = useBottomInset<HTMLElement>('consent', isBannerVisible);

  return (
    <>
      {isBannerVisible && (
        <aside
          ref={bannerRef}
          role="region"
          aria-label="Cookie consent banner"
          className="fixed bottom-[max(env(safe-area-inset-bottom),calc(var(--web-action-height,0px)+var(--web-navigation-height,0px)))] left-4 right-4 md:left-6 md:right-auto md:max-w-md z-popover max-h-[45dvh] overflow-y-auto p-4 rounded-2xl bg-surface-secondary backdrop-blur-xl border border-white/10 shadow-2xl animate-fade-in transition-all duration-300"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="text-xl shrink-0" aria-hidden="true">🍪</span>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">
                  Cookie & Privacy Preferences
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  We use cookies to maintain your session, secure transactions, and improve site performance. You can customize your preferences anytime in our{' '}
                  <Link href="/legal/cookies" className="text-link hover:underline font-semibold">
                    Cookie Policy
                  </Link>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={rejectNonEssential}
                className="flex-1 min-w-[90px] px-3 py-2 text-xs font-bold rounded-xl border border-white/10 text-text-secondary hover:text-white hover:bg-white/5 min-h-11"
              >
                Reject Non-Essential
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={openPreferences}
                className="flex-1 min-w-[90px] px-3 py-2 text-xs font-bold rounded-xl border border-white/10 text-text-secondary hover:text-white hover:bg-white/5 min-h-11"
              >
                Customize
              </Button>
              <Button
                type="button"
                onClick={acceptAll}
                className="w-full sm:w-auto sm:flex-1 min-w-[100px] px-4 py-2 text-xs font-bold rounded-xl bg-accent-purple hover:bg-accent-purple-light text-white transition-all min-h-11 shadow-glow-sm"
              >
                Accept All
              </Button>
            </div>
          </div>
        </aside>
      )}

      <CookiePreferencesModal />
    </>
  );
}
