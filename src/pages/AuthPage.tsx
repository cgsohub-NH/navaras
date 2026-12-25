import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  GraduationCap,
  Lock,
  Mail,
  Shield,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatFriendlyAuthError, isValidEmail } from '../lib/validation';
import { ACADEMIC_YEARS, DEFAULT_BRANCHES, GRADUATION_YEARS, SEMESTERS } from '../lib/constants';
import { fetchBranches } from '../lib/navarasService';
import { compressImageDataUrl } from '../lib/imageUtils';
import { AshokaChakraMotif } from '../components/AshokaChakraMotif';
import { TricolorDivider } from '../components/TricolorDivider';

import { useAppearance } from '../contexts/AppearanceContext';
import { updateMyConsent, updateMyPlatformProfile } from '../lib/platformClient';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  signInWithSupabaseEmail,
  signInWithSupabaseGoogle,
  signUpWithSupabaseEmail,
} from '../lib/supabaseIdeaService';
import type { BranchItem, PageRoute } from '../types';

type AuthMode = 'login' | 'signup' | 'admin' | 'forgot';

export function AuthPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendResetEmail, isAdmin } = useAuth();
  const { appearance } = useAppearance();
  const { showToast } = useToast();

  const [mode, setMode] = useState<AuthMode>('login');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [branches, setBranches] = useState<BranchItem[]>(
    DEFAULT_BRANCHES.map((b) => ({ ...b, active: true }))
  );

  // Personal
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  // Academic
  const [college, setCollege] = useState('');
  const [enrollmentNumber, setEnrollmentNumber] = useState('');
  const [branch, setBranch] = useState(DEFAULT_BRANCHES[0].name);
  const [customBranch, setCustomBranch] = useState('');
  const [courseName, setCourseName] = useState('B.Tech');
  const [yearOfStudy, setYearOfStudy] = useState<string>('1st Year');
  const [currentSemester, setCurrentSemester] = useState<string>('Semester 1');
  const [graduationYear, setGraduationYear] = useState<string>('2029');

  // Account
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchBranches(false).then((items) => {
      if (items.length > 0) {
        setBranches(items);
        setBranch(items[0].name);
      }
    });
  }, []);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageDataUrl(file, {
        maxWidth: 320,
        maxHeight: 320,
        maxChars: 19000,
      });
      setPhotoDataUrl(compressed);
      showToast('Profile photo ready.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleGoogle = async () => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        await signInWithSupabaseGoogle();
        showToast('Redirecting to Google Sign-In...', 'info');
        return;
      }
      await signInWithGoogle();
      showToast('Signed in with Google.', 'success');
      onNavigate(mode === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(formatFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const validateStep1 = (): boolean => {
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return false;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (phone.trim().length < 8) {
      setError('Please enter a valid mobile number.');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    if (college.trim().length < 2) {
      setError('Please enter your college or university name.');
      return false;
    }
    if (enrollmentNumber.trim().length < 3) {
      setError('Please enter your student enrollment number.');
      return false;
    }
    const chosenBranch = branch === 'Other Branch' ? customBranch.trim() : branch.trim();
    if (!chosenBranch) {
      setError('Please select or specify your academic branch.');
      return false;
    }
    if (courseName.trim().length < 2) {
      setError('Please enter your course name (e.g., B.Tech, BCA, B.Des).');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (mode === 'forgot') {
      if (!isValidEmail(email)) {
        setError('Please enter a valid email address.');
        return;
      }
      setLoading(true);
      try {
        await sendResetEmail(email);
        setSuccess('Password reset instructions have been sent to your email address.');
      } catch (err) {
        setError(formatFriendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!validateStep1() || !validateStep2()) return;
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (!termsAccepted || !privacyAccepted) {
        setError('Please accept both the Terms & Conditions and Privacy Policy to continue.');
        return;
      }

      const finalBranch = branch === 'Other Branch' ? customBranch.trim() : branch.trim();
      setLoading(true);
      try {
        if (isSupabaseConfigured) {
          await signUpWithSupabaseEmail(email, password, {
            fullName: fullName.trim(),
            branch: finalBranch,
            year: yearOfStudy,
          });
          showToast('Account created! Please check your email to confirm your registration.', 'success');
          onNavigate('/ideas');
          return;
        }
        await signUpWithEmail(email, password, {
          fullName: fullName.trim(),
          college: college.trim(),
          department: finalBranch,
          branch: finalBranch,
          courseName: courseName.trim(),
          yearOfStudy,
          currentSemester,
          graduationYear,
          enrollmentNumber: enrollmentNumber.trim().toUpperCase(),
          phone: phone.trim(),
          dateOfBirth: dateOfBirth.trim(),
          gender: gender.trim(),
          photoDataUrl,
          termsAccepted,
          privacyAccepted,
        });
        await updateMyPlatformProfile({
          displayName: fullName.trim(),
          collegeName: college.trim(),
          branch: finalBranch,
          yearOfStudy,
          rollNumber: enrollmentNumber.trim().toUpperCase(),
          phone: phone.trim(),
        }).catch(() => undefined);
        await updateMyConsent({
          consentPrivacyAccepted: true,
          consentPublicProfile: true,
          consentMentorContact: true,
          consentAnalytics: true,
        }).catch(() => undefined);
        showToast('Registered! Check your inbox to verify your email and activate your Member ID.', 'success');
        onNavigate('/dashboard');
      } catch (err) {
        setError(formatFriendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        await signInWithSupabaseEmail(email, password);
        showToast('Welcome back to NAVARAS.', 'success');
        onNavigate('/ideas');
        return;
      }
      await signInWithEmail(email, password);
      showToast('Welcome back to NAVARAS.', 'success');
      onNavigate(mode === 'admin' && isAdmin ? '/admin' : '/dashboard');
    } catch (err) {
      setError(formatFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#000080]/40 dark:focus:ring-[#FF9933]/60';

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden shadow-2xl">
        {/* Left Indian Innovation Identity Panel */}
        <div className="lg:col-span-5 bg-[#080B16]/90 backdrop-blur-xl text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <AshokaChakraMotif
            size={280}
            opacity={0.07}
            color="#FFFFFF"
            className="absolute -right-20 top-1/2 -translate-y-1/2 chakra-slow-spin"
          />

          <div className="relative">
            <TricolorDivider className="w-20 mb-5 rounded-full" />
            <p className="text-xs font-semibold tracking-wider uppercase text-[#FF9933] mb-3">
              Open To All Branches · All Years
            </p>
            <h1 className="text-3xl font-bold tracking-tight leading-tight mb-4">
              Join India’s Student Innovation Network
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Engineering, Design, Sciences, Management, Biotechnology, Robotics, and every discipline in between — register once to receive your unique NAVARAS Member ID.
            </p>
          </div>

          <div className="relative mt-10 pt-6 border-t border-white/10 space-y-3 text-xs text-slate-300">
            <p className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#FF9933] shrink-0" />
              Unique Member ID issued as <span className="font-mono text-white">NVR-{new Date().getFullYear()}-XXXXXX</span>
            </p>
            <p className="flex items-center gap-2.5">
              <GraduationCap className="w-4 h-4 text-white shrink-0" />
              17+ academic branches supported with custom option
            </p>
            <p className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#138808] shrink-0" />
              Private PII (enrollment, phone, DOB) strictly isolated
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10">
          {mode !== 'forgot' && (
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {[
                { id: 'login', label: 'Student Login' },
                { id: 'signup', label: 'Register' },
                { id: 'admin', label: 'Admin Login' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setMode(t.id as AuthMode);
                    setStep(1);
                    setError('');
                    setSuccess('');
                  }}
                  data-active={mode === t.id ? 'true' : undefined}
                  className="btn-chip"
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <h2 className="text-2xl font-bold text-[#080B16] dark:text-white mb-1">
            {mode === 'login' && 'Sign in to your account'}
            {mode === 'signup' && 'Student Registration'}
            {mode === 'admin' && 'Administrator sign in'}
            {mode === 'forgot' && 'Reset your password'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            {mode === 'signup'
              ? 'Complete all three steps to unlock Idea Sharing, Events, and Leaderboard Certificates.'
              : mode === 'admin'
              ? 'Authorized administrators are verified strictly by Firestore security rules.'
              : mode === 'forgot'
              ? 'Enter your account email and we will send a password reset link.'
              : 'Use Google Sign-In for instant access, or sign in with your registered email.'}
          </p>

          {/* Multi-step progress indicator for Registration */}
          {mode === 'signup' && (
            <div className="mb-6 grid grid-cols-3 gap-2">
              {[
                { num: 1, label: 'Personal', icon: User },
                { num: 2, label: 'Academic', icon: GraduationCap },
                { num: 3, label: 'Account', icon: Lock },
              ].map((s) => {
                const Icon = s.icon;
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      if (s.num < step) setStep(s.num as 1 | 2 | 3);
                    }}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#FF9933] bg-[#FF9933]/10 text-[#080B16] dark:text-white'
                        : done
                        ? 'border-[#138808]/50 bg-[#138808]/10 text-[#138808] dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-xs font-semibold truncate">
                      {s.num}. {s.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              {success}
            </div>
          )}

          {mode !== 'forgot' && (mode !== 'signup' || step === 1) && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="btn-secondary w-full py-2.5 text-sm"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span>{mode === 'signup' ? 'or register manually' : 'or with email'}</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* REGISTRATION STEP 1: PERSONAL INFO */}
            {mode === 'signup' && step === 1 && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] overflow-hidden flex items-center justify-center shrink-0">
                    {photoDataUrl ? (
                      <img src={photoDataUrl} alt="Profile preview" className="h-full w-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Profile Photo (optional, auto-compressed)
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                      className="text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#080B16] dark:file:text-white hover:file:bg-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name *</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Aarav Mehta"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email Address *</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@college.edu.in"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Mobile Number *</label>
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Date of Birth (optional)</label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Gender (optional)</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Prefer not to say</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    if (validateStep1()) setStep(2);
                  }}
                  className="btn-primary w-full py-2.5 text-sm"
                >
                  Continue to Academic Details
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* REGISTRATION STEP 2: ACADEMIC INFO */}
            {mode === 'signup' && step === 2 && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      College / University Name *
                    </label>
                    <input
                      required
                      value={college}
                      onChange={(e) => setCollege(e.target.value)}
                      placeholder="e.g., National Institute of Technology"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Student Enrollment Number *
                    </label>
                    <input
                      required
                      value={enrollmentNumber}
                      onChange={(e) => setEnrollmentNumber(e.target.value)}
                      placeholder="e.g., 24CSE0412"
                      className={`${inputCls} font-mono uppercase`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Name *
                    </label>
                    <input
                      required
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder="e.g., B.Tech, BCA, B.Des, MBA"
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Department / Branch *
                    </label>
                    <select
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className={inputCls}
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name} ({b.shortCode})
                        </option>
                      ))}
                      {!branches.some((b) => b.name === 'Other Branch') && (
                        <option value="Other Branch">Other Branch</option>
                      )}
                    </select>
                  </div>
                  {branch === 'Other Branch' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Specify Your Branch *
                      </label>
                      <input
                        required
                        value={customBranch}
                        onChange={(e) => setCustomBranch(e.target.value)}
                        placeholder="e.g., Agricultural Engineering, Architecture"
                        className={inputCls}
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Academic Year</label>
                    <select value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} className={inputCls}>
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Current Semester</label>
                    <select value={currentSemester} onChange={(e) => setCurrentSemester(e.target.value)} className={inputCls}>
                      {SEMESTERS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Expected Graduation Year</label>
                    <select value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} className={inputCls}>
                      {GRADUATION_YEARS.map((y) => (
                        <option key={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="btn-secondary px-5 py-2.5 text-sm"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      if (validateStep2()) setStep(3);
                    }}
                    className="btn-primary flex-1 py-2.5 text-sm"
                  >
                    Continue to Account Setup
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* REGISTRATION STEP 3: ACCOUNT SECURITY & CONSENT */}
            {mode === 'signup' && step === 3 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080B16] p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-semibold text-[#080B16] dark:text-white">{fullName}</p>
                  <p>
                    {branch === 'Other Branch' ? customBranch : branch} · {courseName} · {yearOfStudy}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {college} · Enrollment: {enrollmentNumber.toUpperCase()}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password *</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Confirm Password *</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 accent-[#000080]"
                    />
                    <span>I accept the NAVARAS Terms &amp; Conditions and agree to submit authentic student work.</span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 accent-[#138808]"
                    />
                    <span>I agree to the Privacy Policy. My phone, DOB, and enrollment number remain isolated privately.</span>
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="btn-secondary px-5 py-2.5 text-sm"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-accent flex-1 py-2.5 text-sm"
                  >
                    {loading ? 'Creating Member Account...' : 'Complete Registration'}
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* LOGIN / ADMIN / FORGOT */}
            {mode !== 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email Address *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@college.edu.in"
                      className={`${inputCls} pl-9`}
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password *</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="password"
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputCls} pl-9`}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full py-2.5 text-sm"
                >
                  {loading
                    ? 'Please wait...'
                    : mode === 'login'
                    ? 'Sign In'
                    : mode === 'admin'
                    ? 'Sign In as Admin'
                    : 'Send Reset Link'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            {mode === 'forgot' ? (
              <button onClick={() => setMode('login')} className="hover:text-[#000080] dark:hover:text-[#FF9933] font-medium">
                Back to Sign In
              </button>
            ) : (
              <button
                onClick={() => {
                  setMode('forgot');
                  setError('');
                  setSuccess('');
                }}
                className="hover:text-[#000080] dark:hover:text-[#FF9933]"
              >
                Forgot password?
              </button>
            )}
            {mode === 'login' && (
              <button
                onClick={() => {
                  setMode('signup');
                  setStep(1);
                }}
                className="font-semibold text-[#FF9933] hover:underline"
              >
                New Student? Register →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
