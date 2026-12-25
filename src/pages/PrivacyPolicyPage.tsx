import { ArrowLeft, Cookie, Database, Lock, Mail, ShieldCheck } from 'lucide-react';
import type { PageRoute } from '../types';

interface PrivacyPolicyPageProps {
  onNavigate: (route: PageRoute) => void;
}

const LAST_UPDATED = 'December 2026';

export function PrivacyPolicyPage({ onNavigate }: PrivacyPolicyPageProps) {
  return (
    <div className="min-h-screen py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#FF9933] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>

        <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF9933]/35 bg-[#FF9933]/10 px-3 py-1 text-xs font-semibold text-[#C86400] dark:text-[#FFBE7B]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Privacy &amp; Data Protection
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Last updated: {LAST_UPDATED} · NAVARAS – Campus Innovators
          </p>
        </header>

        <article className="space-y-6 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-[#FF9933]" />
              1. Information We Collect
            </h2>
            <p>
              NAVARAS collects only the information needed to operate your student innovation account and platform features:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Account &amp; Profile Details:</strong> Name, email address, academic branch, year of study, college/campus information, optional bio, skills, and profile image.
              </li>
              <li>
                <strong>Platform Activity:</strong> Projects, innovation ideas, daily mission submissions, team memberships, event registrations, mentor bookings, certificates, earning/workforce applications, and XP progress.
              </li>
              <li>
                <strong>Technical &amp; Usage Basics:</strong> Standard browser and device details required to keep authentication sessions working securely and render responsive layouts.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-cyan-500" />
              2. How We Store &amp; Protect Your Data
            </h2>
            <p>
              Authentication and community records are handled using Firebase Authentication and Firestore security rules, while relational records (tasks, XP, mentoring, workforce, and payment logs) are managed on our protected backend API with role-based access control. Optional ideas/stats features may connect to Supabase when enabled.
            </p>
            <p>
              Private contact details (such as email addresses and phone numbers) and sensitive records (such as applications, wallet logs, and payment records) are strictly separated from public profiles. Our Progressive Web App service worker is configured to never cache private API, authentication, wallet, or payment responses offline.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Cookie className="w-4 h-4 text-emerald-500" />
              3. Cookies, Local Storage &amp; Future Advertising
            </h2>
            <p>
              We use browser storage (such as <code className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">localStorage</code>) and essential session tokens to preserve your theme preference (light/dark), sign-in session, and PWA install guide dismissal state.
            </p>
            <p>
              <strong>Third-Party Advertising Notice:</strong> NAVARAS does not currently display third-party programmatic ads (such as Google AdSense). If third-party advertising partners are enabled in the future after formal review and approval, they may use cookies to serve relevant ads, and users will be informed with updated cookie choices. Ads will never be placed inside login, registration, payment, or task-submission workflows.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white">
              4. Your Choices &amp; Privacy Controls
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>You can update your profile and control public directory visibility from your Student Dashboard.</li>
              <li>You may withdraw consent for public display of internal NAVARAS team roles at any time from the Work With NAVARAS section.</li>
              <li>You may request correction or deletion of your account data by contacting us directly.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#FF9933]" />
              5. Contact Us Regarding Privacy
            </h2>
            <p>
              If you have questions about this Privacy Policy or wish to exercise your data rights, email us at{' '}
              <a
                href="mailto:cgsohub@gmail.com"
                className="font-semibold text-[#C86400] dark:text-[#FF9933] hover:underline"
              >
                cgsohub@gmail.com
              </a>{' '}
              or visit our{' '}
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="font-semibold text-[#000080] dark:text-cyan-400 hover:underline"
              >
                Contact Us
              </button>{' '}
              page.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
