import {
  ArrowUp,
  Github,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  Youtube,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { TricolorDivider } from './TricolorDivider';
import { AshokaChakraMotif } from './AshokaChakraMotif';
import { useAppearance } from '../contexts/AppearanceContext';
import { safeUrl } from '../lib/constants';
import type { PageRoute, SiteStats } from '../types';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
  stats: SiteStats;
}

const CONTACT_EMAIL = 'cgsohub@gmail.com';
const WHATSAPP_DISPLAY = '7976437073';
const WHATSAPP_URL = 'https://wa.me/917976437073';
const LINKEDIN_PROFILE_URL = 'https://www.linkedin.com/in/cgso-hub-a16367458';

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L.05 24l6.3-1.65a11.89 11.89 0 0 0 5.71 1.46h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.41ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.64-.24-.37a9.88 9.88 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.88-9.9 9.88Zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function Footer({ onNavigate, stats }: FooterProps) {
  useAppearance();

  const githubHref = safeUrl(stats.githubUrl) || 'https://github.com';
  const rawLinkedin = safeUrl(stats.linkedinUrl);
  const linkedinHref =
    rawLinkedin && rawLinkedin !== 'https://linkedin.com' && rawLinkedin !== 'https://www.linkedin.com'
      ? rawLinkedin
      : LINKEDIN_PROFILE_URL;
  const instagramHref = safeUrl(stats.instagramUrl) || 'https://instagram.com';
  const youtubeHref = safeUrl(stats.youtubeUrl) || 'https://youtube.com';

  const contactEmail =
    stats.officialEmail && stats.officialEmail.trim() && stats.officialEmail !== 'hello@navaras.campus.edu'
      ? stats.officialEmail.trim()
      : CONTACT_EMAIL;

  const realCampusAddress =
    stats.campusAddress &&
    stats.campusAddress.trim() &&
    !stats.campusAddress.toLowerCase().includes('sample address')
      ? stats.campusAddress.trim()
      : '';

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden bg-[#080B16]/94 dark:bg-[#060913]/95 navaras-glass text-white border-t border-white/15">
      <TricolorDivider className="h-[3px]" />
      <AshokaChakraMotif
        size={340}
        opacity={0.045}
        color="#FFFFFF"
        spin
        className="pointer-events-none absolute -right-24 -bottom-24"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand & Mission Column */}
          <div className="lg:col-span-4 space-y-4">
            <button onClick={() => onNavigate('/')} className="inline-flex focus:outline-none">
              <span className="[&_span]:!text-white">
                <BrandLogo size={36} subtitle="Campus Innovators" />
              </span>
            </button>
            <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#FF9933]">
              One Platform. Multiple Opportunities. Unlimited Growth.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Empowering students across every branch and year to connect ideas, lead collaborative teams, build real-world technology, and shape India’s innovation future.
            </p>

            {/* Social Media Links */}
            <div className="flex items-center gap-2.5 pt-2">
              {[
                { href: githubHref, label: 'NAVARAS GitHub', icon: Github },
                { href: linkedinHref, label: 'NAVARAS LinkedIn', icon: Linkedin },
                { href: instagramHref, label: 'NAVARAS Instagram', icon: Instagram },
                { href: youtubeHref, label: 'NAVARAS YouTube', icon: Youtube },
              ].map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="btn-icon !bg-white/10 !border-white/20 !text-slate-200 hover:!text-white hover:!border-[#FF9933]/80"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
              <button
                onClick={() => onNavigate('/innovation')}
                aria-label="Innovation Hub"
                className="btn-icon !bg-white/10 !border-white/20 !text-slate-200 hover:!text-white hover:!border-[#138808]/80"
              >
                <Globe className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Explore Platform */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-white mb-4">Platform</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              {[
                { label: 'Learning Hub', route: '/learn' as PageRoute },
                { label: 'Career & Resume', route: '/career' as PageRoute },
                { label: 'Ventures & Startups', route: '/ventures' as PageRoute },
                { label: 'Competitions', route: '/competitions' as PageRoute },
                { label: 'Innovation Hub', route: '/innovation' as PageRoute },
                { label: 'Project Showcase', route: '/projects' as PageRoute },
                { label: 'Events & Hackathons', route: '/events' as PageRoute },
                { label: 'Plans & Memberships', route: '/plans' as PageRoute },
              ].map((link) => (
                <li key={link.route}>
                  <button
                    onClick={() => onNavigate(link.route)}
                    className="hover:text-[#FF9933] transition-colors inline-flex items-center gap-1 group"
                  >
                    <span className="transition-transform duration-150 group-hover:translate-x-0.5">
                      {link.label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Student Growth */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-semibold text-white mb-4">Growth &amp; Community</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              {[
                { label: 'Network & Direct Chat', route: '/network' as PageRoute },
                { label: 'About Us & Mission', route: '/about' as PageRoute },
                { label: 'Our Team & Leadership', route: '/team' as PageRoute },
                { label: 'Member Directory', route: '/community' as PageRoute },
                { label: 'Student Teams', route: '/teams' as PageRoute },
                { label: 'Leaderboard & Badges', route: '/leaderboard' as PageRoute },
                { label: 'Certificates & Verify', route: '/certificates' as PageRoute },
                { label: 'Business Hub', route: '/business' as PageRoute },
              ].map((link) => (
                <li key={link.route}>
                  <button
                    onClick={() => onNavigate(link.route)}
                    className="hover:text-[#FF9933] transition-colors inline-flex items-center gap-1 group"
                  >
                    <span className="transition-transform duration-150 group-hover:translate-x-0.5">
                      {link.label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-sm font-semibold text-white mb-4">Campus Contact</h3>
            <ul className="space-y-3.5 text-sm text-slate-300">
              <li className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-0.5 text-[#FF9933] shrink-0" />
                <a
                  href={`mailto:${contactEmail}`}
                  className="hover:text-white transition-colors break-all"
                >
                  {contactEmail}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <WhatsAppIcon className="w-4 h-4 mt-0.5 text-[#22C55E] shrink-0" />
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  WhatsApp: {WHATSAPP_DISPLAY}
                </a>
              </li>
              {realCampusAddress && (
                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 mt-0.5 text-[#FF9933] shrink-0" />
                  <span className="leading-snug">{realCampusAddress}</span>
                </li>
              )}
            </ul>

            <div className="pt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="btn-primary rounded-full px-5 py-2 text-xs"
              >
                Contact Us
              </button>
              <button
                onClick={scrollToTop}
                className="btn-secondary rounded-full px-4 py-2 text-xs"
                aria-label="Scroll back to top"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                Top
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="mt-14 pt-6 border-t border-white/12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} NAVARAS – Campus Innovators. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <button onClick={() => onNavigate('/privacy')} className="hover:text-white transition-colors">
              Privacy Policy
            </button>
            <button onClick={() => onNavigate('/terms')} className="hover:text-white transition-colors">
              Terms and Conditions
            </button>
            <button onClick={() => onNavigate('/verify')} className="hover:text-[#FF9933] transition-colors">
              Verify Certificate
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
