import { useState, type FormEvent } from 'react';
import { CheckCircle2, Github, Linkedin, Mail, MapPin, Send } from 'lucide-react';
import { submitContactMessage } from '../lib/firestoreService';
import { isValidEmail } from '../lib/validation';
import { useToast } from '../contexts/ToastContext';
import type { SiteStats } from '../types';

export function ContactPage({ stats }: { stats: SiteStats }) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 2) {
      setError('Please provide a subject.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please enter a message of at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, subject, message });
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Message sent! Our team will respond shortly.', 'success');
    } catch {
      setError('Could not deliver message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <div className="max-w-2xl mb-14 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <p className="text-xs font-medium text-[#7657FF] dark:text-[#00D4FF] mb-2">Contact Us</p>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-3">
          Start a conversation
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Have a partnership idea, workshop request, sponsorship inquiry, or question about joining NAVARAS? Send us a note directly.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Form */}
        <div className="lg:col-span-7 rounded-3xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 sm:p-9 shadow-xl">
          {submitted ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-[#0B1020] dark:text-white mb-2">Message received</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-6">
                Thank you for reaching out. Your message has been stored securely for our admin coordinators to review.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="btn-primary px-6 py-2.5 text-sm"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Name *</label>
                  <input
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email *</label>
                  <input
                    required
                    type="email"
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Subject *</label>
                <input
                  required
                  maxLength={180}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Workshop collaboration, membership, media..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Message *</label>
                <textarea
                  required
                  rows={5}
                  maxLength={2500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us how we can help..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary px-6 py-3 text-sm"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Submit Message'}
              </button>
            </form>
          )}
        </div>

        {/* Contact Details & Location Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 sm:p-7 space-y-5 shadow-xl">
            <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white">Campus Details</h2>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#7657FF] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Official Email</p>
                <a href={`mailto:${stats.officialEmail}`} className="text-sm font-medium text-[#0B1020] dark:text-white hover:text-[#7657FF]">
                  {stats.officialEmail}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#00D4FF] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Campus Location</p>
                <p className="text-sm font-medium text-[#0B1020] dark:text-white leading-snug">{stats.campusAddress}</p>
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary px-4 py-2 text-xs"
              >
                <Linkedin className="w-4 h-4" /> LinkedIn
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary px-4 py-2 text-xs"
              >
                <Github className="w-4 h-4" /> GitHub
              </a>
            </div>
          </div>

          {/* Architectural Campus Location Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#0B1020] p-6 text-white navaras-grid relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-[#7657FF]/25 blur-3xl pointer-events-none" />
            <p className="text-xs text-[#00D4FF] mb-2">Studio Access</p>
            <h3 className="text-lg font-semibold mb-2">Innovation Block B · Level 3</h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              Open Monday–Friday, 09:00 AM to 08:30 PM. Registered project teams may request extended evening badge access through the Lab Operations team.
            </p>
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-[11px] text-slate-300">
              <div>
                <p className="text-white font-semibold">Studio 204</p>
                <p>Robotics Lab</p>
              </div>
              <div>
                <p className="text-white font-semibold">Room 310</p>
                <p>Design Commons</p>
              </div>
              <div>
                <p className="text-white font-semibold">Hall B1</p>
                <p>Demo Atrium</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
