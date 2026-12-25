import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, ShieldAlert, XCircle } from 'lucide-react';
import { fetchCertificateById } from '../lib/navarasService';
import { verifyPublicCertificate, type VerifiedCertificateDTO } from '../lib/platformClient';
import { downloadCertificatePdf, generateCertificateQrDataUrl } from '../lib/certificatePdf';
import { AshokaChakraMotif } from '../components/AshokaChakraMotif';
import { TricolorDivider } from '../components/TricolorDivider';
import type { CertificateItem } from '../types';

export function VerifyCertificatePage({
  certId,
  onBack,
}: {
  certId: string;
  onBack: () => void;
}) {
  const [cert, setCert] = useState<CertificateItem | null>(null);
  const [pgCert, setPgCert] = useState<VerifiedCertificateDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    setLoading(true);
    setCert(null);
    setPgCert(null);
    fetchCertificateById(certId)
      .then(async (res) => {
        if (res) {
          setCert(res);
          generateCertificateQrDataUrl(res.certId).then(setQrUrl).catch(() => undefined);
          return;
        }
        const verified = await verifyPublicCertificate(certId).catch(() => null);
        if (verified) {
          setPgCert(verified);
          generateCertificateQrDataUrl(verified.certCode).then(setQrUrl).catch(() => undefined);
        }
      })
      .finally(() => setLoading(false));
  }, [certId]);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-14">
      <button
        onClick={onBack}
        className="btn-chip mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Certificates
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-hidden shadow-lg">
        <TricolorDivider className="h-1.5" />
        <div className="p-8 sm:p-10 relative">
          <AshokaChakraMotif
            size={200}
            opacity={0.05}
            color="#000080"
            className="absolute right-6 bottom-6"
          />

          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1">
              NAVARAS Public Verification Ledger
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#080B16] dark:text-white mb-6">
              Certificate Verification
            </h1>

            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Verifying Certificate ID {certId}...</div>
            ) : pgCert ? (
              <div className="space-y-6">
                <div
                  className={`rounded-xl border p-5 flex items-center gap-3.5 ${
                    pgCert.status === 'issued'
                      ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10'
                      : 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10'
                  }`}
                >
                  {pgCert.status === 'issued' ? (
                    <CheckCircle2 className="w-8 h-8 text-[#138808] dark:text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-8 h-8 text-amber-600 shrink-0" />
                  )}
                  <div>
                    <h2 className="text-base font-bold text-[#080B16] dark:text-white">
                      {pgCert.status === 'issued'
                        ? 'Authentic & Verified NAVARAS Certificate'
                        : 'Certificate Revoked'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Cryptographically fingerprinted in the NAVARAS PostgreSQL Verification Ledger.
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Certificate Code</dt>
                    <dd className="font-mono font-bold text-[#000080] dark:text-[#FF9933] mt-0.5">{pgCert.certCode}</dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Recipient</dt>
                    <dd className="font-bold text-[#080B16] dark:text-white mt-0.5">{pgCert.recipientName}</dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Title &amp; Rank</dt>
                    <dd className="font-semibold text-[#080B16] dark:text-white mt-0.5">{pgCert.title} ({pgCert.rankTitle})</dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">College &amp; Cycle</dt>
                    <dd className="text-[#080B16] dark:text-slate-200 mt-0.5">
                      {pgCert.collegeName || 'NAVARAS Member'} · {pgCert.periodLabel}
                    </dd>
                  </div>
                </dl>
                <div className="flex items-center gap-3 pt-2">
                  {qrUrl && <img src={qrUrl} alt="QR Code" className="w-16 h-16 rounded border border-slate-200" />}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#080B16] dark:text-white">SHA-256 Verification Hash</p>
                    <p className="font-mono text-[10px] text-slate-500 break-all">{pgCert.verificationHash}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Issued by {pgCert.issuedByName}</p>
                  </div>
                </div>
              </div>
            ) : !cert ? (
              <div className="rounded-xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 p-6 flex items-start gap-4">
                <XCircle className="w-8 h-8 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-lg font-bold text-rose-800 dark:text-rose-200">
                    Certificate Not Found
                  </h2>
                  <p className="text-sm text-rose-700 dark:text-rose-300 mt-1">
                    No official NAVARAS certificate matches ID <span className="font-mono font-semibold">{certId}</span>. Please double-check the code or QR link.
                  </p>
                </div>
              </div>
            ) : cert.status === 'revoked' ? (
              <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-6 flex items-start gap-4">
                <ShieldAlert className="w-8 h-8 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-lg font-bold text-amber-900 dark:text-amber-200">
                    Certificate Revoked
                  </h2>
                  <p className="text-sm text-amber-800 dark:text-amber-300 mt-1">
                    Certificate <span className="font-mono font-semibold">{cert.certId}</span> issued to{' '}
                    <strong>{cert.studentName}</strong> was revoked by NAVARAS administration.
                  </p>
                  {cert.revokedReason && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-2">
                      Reason: {cert.revokedReason}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 p-5 flex items-center gap-3.5">
                  <CheckCircle2 className="w-8 h-8 text-[#138808] dark:text-emerald-400 shrink-0" />
                  <div>
                    <h2 className="text-base font-bold text-[#138808] dark:text-emerald-300">
                      Authentic &amp; Verified Certificate
                    </h2>
                    <p className="text-xs text-emerald-800 dark:text-emerald-200/80">
                      This record matches an immutable NAVARAS leaderboard snapshot.
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Certificate ID</dt>
                    <dd className="font-mono font-bold text-[#000080] dark:text-[#FF9933] mt-0.5">{cert.certId}</dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Recipient</dt>
                    <dd className="font-bold text-[#080B16] dark:text-white mt-0.5">{cert.studentName}</dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Award Title</dt>
                    <dd className="font-semibold text-[#080B16] dark:text-white mt-0.5">{cert.rankTitle}</dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Verified Score</dt>
                    <dd className="font-semibold text-[#080B16] dark:text-white tabular-nums mt-0.5">
                      Rank #{cert.rank} · {cert.points.toLocaleString()} XP
                    </dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Branch &amp; College</dt>
                    <dd className="text-[#080B16] dark:text-slate-200 mt-0.5">
                      {[cert.branch, cert.college].filter(Boolean).join(' · ') || 'NAVARAS Member'}
                    </dd>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#080B16] border border-slate-100 dark:border-slate-800">
                    <dt className="text-xs text-slate-500">Cycle &amp; Issued Date</dt>
                    <dd className="text-[#080B16] dark:text-slate-200 mt-0.5">
                      {cert.periodLabel} · {cert.issuedDateLabel}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    {qrUrl && <img src={qrUrl} alt="QR Code" className="w-16 h-16 rounded border border-slate-200" />}
                    <div className="text-xs text-slate-500">
                      <p className="font-semibold text-[#080B16] dark:text-white">Snapshot ID</p>
                      <p className="font-mono">{cert.snapshotId}</p>
                      <p>Issued by {cert.issuedByName}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => downloadCertificatePdf(cert)}
                    className="btn-accent px-5 py-2.5 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF Copy
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
