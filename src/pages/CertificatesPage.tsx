import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchUserCertificates } from '../lib/navarasService';
import { downloadCertificatePdf, generateCertificateQrDataUrl } from '../lib/certificatePdf';
import { AshokaChakraMotif } from '../components/AshokaChakraMotif';
import { TricolorDivider } from '../components/TricolorDivider';
import type { CertificateItem, PageRoute } from '../types';

export function CertificatesPage({
  onNavigate,
  onOpenVerify,
}: {
  onNavigate: (route: PageRoute) => void;
  onOpenVerify: (certId: string) => void;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifyInput, setVerifyInput] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<CertificateItem | null>(null);
  const [previewQr, setPreviewQr] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetchUserCertificates(user.uid)
      .then(setCerts)
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (!previewCert) {
      setPreviewQr('');
      return;
    }
    generateCertificateQrDataUrl(previewCert.certId).then(setPreviewQr).catch(() => setPreviewQr(''));
  }, [previewCert]);

  const handleDownload = async (cert: CertificateItem) => {
    setDownloadingId(cert.certId);
    try {
      await downloadCertificatePdf(cert);
      showToast('Certificate PDF downloaded.', 'success');
    } catch {
      showToast('Unable to generate PDF. Please try again.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl">
        <div>
          <TricolorDivider className="w-20 mb-4 rounded-full" />
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FF9933] mb-2">
            Verified Achievements
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white">
            Official Certificates
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Top 5 leaderboard achievers receive cryptographically traceable PDF certificates with scannable QR verification.
          </p>
        </div>

        {/* Public Certificate Lookup */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (verifyInput.trim()) onOpenVerify(verifyInput.trim());
          }}
          className="flex items-center gap-2 w-full md:w-auto"
        >
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Verify Certificate ID..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] pl-9 pr-3 py-2 text-sm font-mono text-[#080B16] dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="btn-primary px-5 py-2 text-xs shrink-0"
          >
            Verify
          </button>
        </form>
      </div>

      {/* Rank Tier Reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { rank: 1, title: 'Outstanding Innovator', accent: 'border-t-[#FF9933]' },
          { rank: 2, title: 'Excellence in Innovation', accent: 'border-t-[#000080]' },
          { rank: 3, title: 'Emerging Innovator', accent: 'border-t-[#138808]' },
          { rank: 4, title: 'Innovation Contributor', accent: 'border-t-slate-400' },
          { rank: 5, title: 'Active Innovator', accent: 'border-t-slate-400' },
        ].map((item) => (
          <div
            key={item.rank}
            className={`rounded-xl border border-slate-200 dark:border-slate-800 border-t-2 ${item.accent} bg-white dark:bg-[#0D1326] p-4`}
          >
            <p className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">RANK #{item.rank}</p>
            <p className="mt-1 text-sm font-semibold text-[#080B16] dark:text-white leading-snug">{item.title}</p>
          </div>
        ))}
      </div>

      {/* User Certificates */}
      {!user ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-12 text-center">
          <Award className="w-10 h-10 text-[#FF9933] mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-[#080B16] dark:text-white mb-1">
            Sign in to view your certificates
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Already have a Certificate ID? Use the verification box above anytime without signing in.
          </p>
          <button
            onClick={() => onNavigate('/auth')}
            className="btn-primary px-6 py-2.5 text-sm"
          >
            Sign In
          </button>
        </div>
      ) : loading ? (
        <div className="h-44 rounded-2xl bg-slate-100 dark:bg-[#0D1326] animate-pulse" />
      ) : certs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] p-12 text-center">
          <ShieldCheck className="w-10 h-10 text-[#138808] dark:text-emerald-400 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-[#080B16] dark:text-white mb-1">
            No certificates issued to your account yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-5">
            Contribute ideas, ship projects, and participate in events to climb into the Top 5 leaderboard and earn official NAVARAS certificates.
          </p>
          <button
            onClick={() => onNavigate('/leaderboard')}
            className="btn-secondary px-6 py-2.5 text-sm"
          >
            View Leaderboard
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {certs.map((cert) => (
            <div
              key={cert.certId}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-hidden shadow-sm"
            >
              <TricolorDivider />
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono text-[#000080] dark:text-[#FF9933] font-semibold">
                      {cert.certId}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[#080B16] dark:text-white">
                      {cert.rankTitle}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {cert.periodLabel} · Issued {cert.issuedDateLabel}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                      cert.status === 'issued'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {cert.status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-400 block">Rank</span>
                    <span className="font-bold tabular-nums">#{cert.rank}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Verified Score</span>
                    <span className="font-bold tabular-nums">{cert.points.toLocaleString()} XP</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    onClick={() => handleDownload(cert)}
                    disabled={downloadingId === cert.certId}
                    className="btn-accent px-5 py-2 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingId === cert.certId ? 'Generating PDF...' : 'Download PDF'}
                  </button>
                  <button
                    onClick={() => setPreviewCert(cert)}
                    className="btn-secondary px-4 py-2 text-xs"
                  >
                    Preview
                  </button>
                  <button
                    onClick={() => onOpenVerify(cert.certId)}
                    className="btn-secondary px-4 py-2 text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Verify Page
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Printable Certificate Preview Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 navaras-glass"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="w-full max-w-3xl rounded-xl overflow-hidden bg-white text-[#080B16] shadow-2xl border-4 border-[#080B16]"
            onClick={(e) => e.stopPropagation()}
          >
            <TricolorDivider className="h-2" />
            <div className="relative p-8 sm:p-12 text-center">
              <AshokaChakraMotif
                size={220}
                opacity={0.08}
                color="#000080"
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              />
              <div className="relative space-y-4">
                <AshokaChakraMotif size={36} opacity={0.95} color="#000080" className="mx-auto" />
                <p className="text-xs font-bold tracking-widest uppercase text-[#080B16]">
                  NAVARAS · Campus Innovators
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#000080] tracking-wide">
                  CERTIFICATE OF ACHIEVEMENT
                </h2>
                <p className="text-xs text-slate-500">This certificate is proudly presented to</p>
                <p className="text-3xl sm:text-4xl font-serif font-bold text-[#080B16]">
                  {previewCert.studentName}
                </p>
                <p className="text-xs text-slate-600">
                  {[previewCert.branch, previewCert.college, previewCert.memberId ? `ID: ${previewCert.memberId}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <div className="inline-block rounded-lg border border-[#000080]/40 bg-slate-50 px-6 py-2.5 text-sm font-bold text-[#000080]">
                  {previewCert.rankTitle}
                </div>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  For securing Rank #{previewCert.rank} with {previewCert.points.toLocaleString()} verified XP in {previewCert.periodLabel}.
                </p>

                <div className="pt-6 mt-6 border-t border-slate-200 flex items-center justify-between text-left gap-4">
                  <div className="text-[11px]">
                    <p className="font-bold text-[#080B16]">Certificate ID</p>
                    <p className="font-mono text-[#000080]">{previewCert.certId}</p>
                    <p className="mt-1 text-slate-500">Issued {previewCert.issuedDateLabel}</p>
                  </div>
                  <div className="text-center text-[11px]">
                    <p className="font-semibold text-[#080B16] border-t border-slate-400 pt-1 px-4">
                      {previewCert.issuedByName}
                    </p>
                    <p className="text-slate-500">Authorized Signatory</p>
                  </div>
                  {previewQr ? (
                    <div className="text-center">
                      <img src={previewQr} alt="QR verification" className="w-16 h-16 border border-slate-200" />
                      <p className="text-[9px] font-bold text-[#000080] mt-0.5 flex items-center justify-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> VERIFY
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="pt-4 flex items-center justify-center gap-3">
                  <button
                    onClick={() => handleDownload(previewCert)}
                    className="btn-accent px-5 py-2 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Vector PDF
                  </button>
                  <button
                    onClick={() => setPreviewCert(null)}
                    className="btn-secondary px-5 py-2 text-xs"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
            <TricolorDivider className="h-2" />
          </div>
        </div>
      )}
    </div>
  );
}
