import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, testConnection } from '../lib/firebase';
import { getInitials, generateMemberId } from '../lib/constants';
import { clampStr } from '../lib/validation';
import { claimEnrollmentNumber } from '../lib/navarasService';
import type { UserPrivateInfo, UserProfile } from '../types';

export interface SignupExtra {
  fullName: string;
  college: string;
  department: string;
  branch?: string;
  courseName?: string;
  yearOfStudy: string;
  currentSemester?: string;
  graduationYear?: string;
  enrollmentNumber?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  photoDataUrl?: string;
  termsAccepted?: boolean;
  privacyAccepted?: boolean;
}

export interface PrivateInfoPatch {
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  enrollmentNumber?: string;
  notificationsEnabled?: boolean;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, extra: SignupExtra) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUserProfile: (patch: Partial<UserProfile>, privatePatch?: PrivateInfoPatch) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const loadProfileData = useCallback(async (firebaseUser: User, signupExtra?: SignupExtra) => {
    const emailVerified = firebaseUser.emailVerified;
    const isBootstrapAdmin =
      emailVerified && firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let adminDocExists = false;
    if (emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        adminDocExists = adminSnap.exists();
      } catch {
        adminDocExists = false;
      }
    }
    setIsAdmin(isBootstrapAdmin || adminDocExists);

    const userRef = doc(db, 'users', firebaseUser.uid);
    const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        if (data.role === 'admin' && emailVerified) setIsAdmin(true);
      } else if (emailVerified) {
        const name = clampStr(signupExtra?.fullName || firebaseUser.displayName || 'NAVARAS Member', 100);
        const branchVal = clampStr(signupExtra?.branch || signupExtra?.department || '', 120);
        const newProfile: UserProfile = {
          uid: firebaseUser.uid,
          displayName: name,
          memberId: generateMemberId(),
          college: clampStr(signupExtra?.college || '', 150),
          department: clampStr(signupExtra?.department || branchVal, 120),
          branch: branchVal,
          courseName: clampStr(signupExtra?.courseName || '', 120),
          yearOfStudy: clampStr(signupExtra?.yearOfStudy || '', 40),
          currentSemester: clampStr(signupExtra?.currentSemester || '', 40),
          graduationYear: clampStr(signupExtra?.graduationYear || '', 10),
          ...(signupExtra?.photoDataUrl ? { photoDataUrl: signupExtra.photoDataUrl.slice(0, 20000) } : {}),
          verified: false,
          bio: '',
          skills: [],
          interests: [],
          github: '',
          linkedin: '',
          portfolio: '',
          initials: getInitials(name),
          isPublic: true,
          role: 'student',
        };
        await setDoc(userRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(newProfile);
        if (signupExtra?.enrollmentNumber) {
          await claimEnrollmentNumber(signupExtra.enrollmentNumber, firebaseUser.uid).catch(() => undefined);
        }
      } else {
        setProfile({
          uid: firebaseUser.uid,
          displayName: signupExtra?.fullName || firebaseUser.displayName || 'NAVARAS Member',
          college: signupExtra?.college || '',
          department: signupExtra?.department || '',
          branch: signupExtra?.branch || signupExtra?.department || '',
          courseName: signupExtra?.courseName || '',
          yearOfStudy: signupExtra?.yearOfStudy || '',
          currentSemester: signupExtra?.currentSemester || '',
          graduationYear: signupExtra?.graduationYear || '',
          photoDataUrl: signupExtra?.photoDataUrl,
          initials: getInitials(signupExtra?.fullName || firebaseUser.displayName || 'NV'),
          isPublic: true,
          role: 'student',
        });
      }
    } catch (err) {
      console.warn('Could not load user profile:', err);
    }

    try {
      const privSnap = await getDoc(privateRef);
      if (privSnap.exists()) {
        setPrivateInfo(privSnap.data() as UserPrivateInfo);
      } else if (emailVerified) {
        const newPriv: UserPrivateInfo = {
          uid: firebaseUser.uid,
          email: clampStr(firebaseUser.email || '', 200),
          phone: clampStr(signupExtra?.phone || '', 40),
          ...(signupExtra?.dateOfBirth ? { dateOfBirth: clampStr(signupExtra.dateOfBirth, 20) } : {}),
          ...(signupExtra?.gender ? { gender: clampStr(signupExtra.gender, 40) } : {}),
          ...(signupExtra?.enrollmentNumber ? { enrollmentNumber: clampStr(signupExtra.enrollmentNumber, 80) } : {}),
          termsAccepted: Boolean(signupExtra?.termsAccepted ?? true),
          privacyAccepted: Boolean(signupExtra?.privacyAccepted ?? true),
          notificationsEnabled: true,
        };
        await setDoc(privateRef, {
          ...newPriv,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setPrivateInfo(newPriv);
      } else {
        setPrivateInfo({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          phone: signupExtra?.phone || '',
          dateOfBirth: signupExtra?.dateOfBirth,
          gender: signupExtra?.gender,
          enrollmentNumber: signupExtra?.enrollmentNumber,
          termsAccepted: signupExtra?.termsAccepted,
          privacyAccepted: signupExtra?.privacyAccepted,
          notificationsEnabled: true,
        });
      }
    } catch (err) {
      console.warn('Could not load private info:', err);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadProfileData(firebaseUser);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadProfileData]);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    await loadProfileData(cred.user);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await loadProfileData(cred.user);
  };

  const signUpWithEmail = async (email: string, password: string, extra: SignupExtra) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: clampStr(extra.fullName, 100) });
    // Store non-PII draft temporarily so post-verification profile creation can seed fields cleanly
    try {
      sessionStorage.setItem(
        `navaras_reg_${cred.user.uid}`,
        JSON.stringify({
          fullName: clampStr(extra.fullName, 100),
          college: clampStr(extra.college, 150),
          department: clampStr(extra.department, 120),
          branch: clampStr(extra.branch || extra.department, 120),
          courseName: clampStr(extra.courseName || '', 120),
          yearOfStudy: clampStr(extra.yearOfStudy, 40),
          currentSemester: clampStr(extra.currentSemester || '', 40),
          graduationYear: clampStr(extra.graduationYear || '', 10),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    await sendEmailVerification(cred.user).catch(() => undefined);
    await loadProfileData(cred.user, extra);
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      let draft: SignupExtra | undefined;
      try {
        const raw = sessionStorage.getItem(`navaras_reg_${auth.currentUser.uid}`);
        if (raw) {
          draft = JSON.parse(raw) as SignupExtra;
          if (auth.currentUser.emailVerified) {
            sessionStorage.removeItem(`navaras_reg_${auth.currentUser.uid}`);
          }
        }
      } catch {
        draft = undefined;
      }
      await loadProfileData(auth.currentUser, draft);
    }
  };

  const updateUserProfile = async (
    patch: Partial<UserProfile>,
    privatePatch?: PrivateInfoPatch
  ) => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) {
      payload.displayName = clampStr(patch.displayName, 100);
      payload.initials = getInitials(patch.displayName);
    }
    if (patch.memberId !== undefined) payload.memberId = clampStr(patch.memberId, 32);
    if (patch.college !== undefined) payload.college = clampStr(patch.college, 150);
    if (patch.department !== undefined) payload.department = clampStr(patch.department, 120);
    if (patch.branch !== undefined) payload.branch = clampStr(patch.branch, 120);
    if (patch.courseName !== undefined) payload.courseName = clampStr(patch.courseName, 120);
    if (patch.yearOfStudy !== undefined) payload.yearOfStudy = clampStr(patch.yearOfStudy, 40);
    if (patch.currentSemester !== undefined) payload.currentSemester = clampStr(patch.currentSemester, 40);
    if (patch.graduationYear !== undefined) payload.graduationYear = clampStr(patch.graduationYear, 10);
    if (patch.photoDataUrl !== undefined) payload.photoDataUrl = patch.photoDataUrl.slice(0, 20000);
    if (patch.bio !== undefined) payload.bio = clampStr(patch.bio, 600);
    if (patch.skills !== undefined) payload.skills = patch.skills.slice(0, 15);
    if (patch.interests !== undefined) payload.interests = patch.interests.slice(0, 15);
    if (patch.github !== undefined) payload.github = clampStr(patch.github, 240);
    if (patch.linkedin !== undefined) payload.linkedin = clampStr(patch.linkedin, 240);
    if (patch.portfolio !== undefined) payload.portfolio = clampStr(patch.portfolio, 240);
    if (patch.isPublic !== undefined) payload.isPublic = Boolean(patch.isPublic);

    await updateDoc(doc(db, 'users', uid), payload);

    if (privatePatch) {
      if (privatePatch.enrollmentNumber && privatePatch.enrollmentNumber.trim()) {
        await claimEnrollmentNumber(privatePatch.enrollmentNumber.trim(), uid);
      }
      const privPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (privatePatch.phone !== undefined) privPayload.phone = clampStr(privatePatch.phone, 40);
      if (privatePatch.dateOfBirth !== undefined) privPayload.dateOfBirth = clampStr(privatePatch.dateOfBirth, 20);
      if (privatePatch.gender !== undefined) privPayload.gender = clampStr(privatePatch.gender, 40);
      if (privatePatch.enrollmentNumber !== undefined) {
        privPayload.enrollmentNumber = clampStr(privatePatch.enrollmentNumber, 80);
      }
      if (privatePatch.notificationsEnabled !== undefined) {
        privPayload.notificationsEnabled = Boolean(privatePatch.notificationsEnabled);
      }
      await updateDoc(doc(db, 'users', uid, 'private', 'info'), privPayload);
    }

    await loadProfileData(auth.currentUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        privateInfo,
        authReady,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetEmail,
        resendVerification,
        logout,
        refreshProfile,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
