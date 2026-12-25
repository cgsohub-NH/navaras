import { ArrowLeft, Award, FileText, Mail, ShieldAlert, Users } from 'lucide-react';
import type { PageRoute } from '../types';

interface TermsPageProps {
  onNavigate: (route: PageRoute) => void;
}

const LAST_UPDATED = 'December 2026';

export function TermsPage({ onNavigate }: TermsPageProps) {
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
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            <FileText className="w-3.5 h-3.5" />
            Platform Agreement
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white tracking-tight">
            Terms and Conditions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Last updated: {LAST_UPDATED} · NAVARAS – Campus Innovators
          </p>
        </header>

        <article className="space-y-6 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#FF9933]" />
              1. Student Accounts &amp; Conduct
            </h2>
            <p>
              By creating an account or participating on NAVARAS, you agree to provide accurate profile information, safeguard your login credentials, and treat fellow students, mentors, and administrators with respect.
            </p>
            <p>
              Harassment, spam, impersonation, unauthorized scraping, or attempts to bypass role-based access controls may result in account suspension or removal.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-500" />
              2. Original Work, Moderation &amp; Intellectual Property
            </h2>
            <p>
              You retain ownership of the original projects, ideas, and code you submit to NAVARAS. By publishing a project or idea publicly, you grant NAVARAS permission to display it within the platform showcase and community feeds with proper attribution.
            </p>
            <p>
              Submissions must be your own work or properly credit all team members and open-source licenses. Administrators reserve the right to review, moderate, reject, or remove plagiarized, harmful, or misleading content.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-500" />
              3. Events, Certificates, XP &amp; Earning Programs
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Event seats and competition registrations are managed on availability and eligibility criteria set by organizers.</li>
              <li>Certificates, badges, ranks, and XP are issued strictly for verified participation and approved submissions; attempts to manipulate XP or submissions will be reversed.</li>
              <li>Internal NAVARAS hiring roles and earning opportunities are governed by individual agreements and admin review. Recorded stipends or payouts are issued only after approved work verification.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white">
              4. Service Availability &amp; Updates
            </h2>
            <p>
              NAVARAS is provided on an &ldquo;as is&rdquo; basis as an evolving student innovation platform. Features, learning resources, and these Terms may be updated periodically. Continued use of the platform after updates signifies acceptance of the revised Terms.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]/90 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#080B16] dark:text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#FF9933]" />
              5. Questions &amp; Support
            </h2>
            <p>
              For questions about these Terms and Conditions, contact us at{' '}
              <a
                href="mailto:cgsohub@gmail.com"
                className="font-semibold text-[#C86400] dark:text-[#FF9933] hover:underline"
              >
                cgsohub@gmail.com
              </a>{' '}
              or visit{' '}
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="font-semibold text-[#000080] dark:text-cyan-400 hover:underline"
              >
                Contact Us
              </button>
              . Please also review our{' '}
              <button
                type="button"
                onClick={() => onNavigate('/privacy')}
                className="font-semibold text-[#000080] dark:text-cyan-400 hover:underline"
              >
                Privacy Policy
              </button>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
