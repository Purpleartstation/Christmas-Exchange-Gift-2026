import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_EVENT_ID,
  type ParticipantRecord,
  type UserProfile,
} from '../types/exchange';
import {
  ensureAdminUserProfile,
  registerParticipantRecords,
  uploadWishlistImage,
} from '../services/exchangeService';

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  participant: ParticipantRecord | null;
  isAdmin: boolean;
  needsGoogleEnrollment: boolean;
  profileLoading: boolean;
  signUpWithEmail: (params: {
    fullName: string;
    anonymousName: string;
    email: string;
    password: string;
    wishlist: string[];
    wishlistImageFile?: Blob | null;
    wishlistImageUrl?: string | null;
  }) => Promise<void>;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ needsEnrollment: boolean; isAdmin: boolean }>;
  signInWithGoogle: () => Promise<{ needsEnrollment: boolean; isAdmin: boolean }>;
  completeGoogleRegistration: (
    fullName: string,
    anonymousName: string,
    wishlist: string[],
    options?: {
      wishlistImageFile?: Blob | null;
      wishlistImageUrl?: string | null;
    }
  ) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshAccountState: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address is already registered. Please log in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in the Firebase Console (Authentication → Sign-in method). You can enable it there or sign in with Google.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [participant, setParticipant] = useState<ParticipantRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadAccountState = useCallback(async (user: User | null): Promise<{
    isAdminUser: boolean;
    hasParticipant: boolean;
  }> => {
    if (!user) {
      setUserProfile(null);
      setParticipant(null);
      setIsAdmin(false);
      return { isAdminUser: false, hasParticipant: false };
    }

    setProfileLoading(true);
    try {
      const bootstrappedAdmin =
        user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified;

      let adminRecordExists = false;
      if (!bootstrappedAdmin) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          adminRecordExists = adminSnap.exists();
        } catch {
          adminRecordExists = false;
        }
      }

      const adminFlag = bootstrappedAdmin || adminRecordExists;
      setIsAdmin(adminFlag);

      let profile: UserProfile | null = null;
      const userPath = `users/${user.uid}`;
      try {
        const userSnap = await getDoc(doc(db, 'users', user.uid));
        if (userSnap.exists()) {
          profile = userSnap.data() as UserProfile;
        } else if (bootstrappedAdmin) {
          profile = await ensureAdminUserProfile(
            user.uid,
            user.displayName || 'Event Organizer',
            user.email || BOOTSTRAPPED_ADMIN_EMAIL
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userPath);
      }
      setUserProfile(profile);

      let partRecord: ParticipantRecord | null = null;
      const partId = `${DEFAULT_EVENT_ID}_${user.uid}`;
      const partPath = `participants/${partId}`;
      try {
        const partSnap = await getDoc(doc(db, 'participants', partId));
        if (partSnap.exists()) {
          partRecord = partSnap.data() as ParticipantRecord;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, partPath);
      }
      setParticipant(partRecord);

      return {
        isAdminUser: adminFlag,
        hasParticipant: partRecord !== null,
      };
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      void loadAccountState(user);
    });
    return unsub;
  }, [loadAccountState]);

  const refreshAccountState = useCallback(async () => {
    await loadAccountState(auth.currentUser);
  }, [loadAccountState]);

  const signUpWithEmail = useCallback(
    async (params: {
      fullName: string;
      anonymousName: string;
      email: string;
      password: string;
      wishlist: string[];
      wishlistImageFile?: Blob | null;
      wishlistImageUrl?: string | null;
    }) => {
      const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
      await updateProfile(cred.user, { displayName: params.fullName });

      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking verification email
      }

      let resolvedImageUrl: string | null = params.wishlistImageUrl || null;
      if (params.wishlistImageFile) {
        resolvedImageUrl = await uploadWishlistImage(params.wishlistImageFile);
      }

      await registerParticipantRecords({
        uid: cred.user.uid,
        fullName: params.fullName,
        anonymousName: params.anonymousName,
        email: params.email,
        wishlist: params.wishlist,
        wishlistImageUrl: resolvedImageUrl,
        createUserDoc: true,
        isBootstrappedAdmin: false,
      });

      await loadAccountState(cred.user);
    },
    [loadAccountState]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const result = await loadAccountState(cred.user);
      return {
        needsEnrollment: !result.hasParticipant && !result.isAdminUser,
        isAdmin: result.isAdminUser,
      };
    },
    [loadAccountState]
  );

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const result = await loadAccountState(cred.user);
    return {
      needsEnrollment: !result.hasParticipant && !result.isAdminUser,
      isAdmin: result.isAdminUser,
    };
  }, [loadAccountState]);

  const completeGoogleRegistration = useCallback(
    async (
      fullName: string,
      anonymousName: string,
      wishlist: string[],
      options?: {
        wishlistImageFile?: Blob | null;
        wishlistImageUrl?: string | null;
      }
    ) => {
      const user = auth.currentUser;
      if (!user) throw new Error('You must be signed in first.');
      const bootstrapped =
        user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified;

      let resolvedImageUrl: string | null = options?.wishlistImageUrl || null;
      if (options?.wishlistImageFile) {
        resolvedImageUrl = await uploadWishlistImage(options.wishlistImageFile);
      }

      await registerParticipantRecords({
        uid: user.uid,
        fullName,
        anonymousName,
        email: user.email || '',
        wishlist,
        wishlistImageUrl: resolvedImageUrl,
        createUserDoc: userProfile === null,
        isBootstrappedAdmin: bootstrapped,
      });
      await loadAccountState(user);
    },
    [loadAccountState, userProfile]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('You must be signed in first.');
    await sendEmailVerification(user);
  }, []);

  const reloadAuthUser = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return false;
    await user.reload();
    await user.getIdToken(true);
    const result = await loadAccountState(auth.currentUser);
    return result.isAdminUser;
  }, [loadAccountState]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    setParticipant(null);
    setIsAdmin(false);
  }, []);

  const needsGoogleEnrollment =
    authReady && firebaseUser !== null && !profileLoading && participant === null && !isAdmin;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        userProfile,
        participant,
        isAdmin,
        needsGoogleEnrollment,
        profileLoading,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        completeGoogleRegistration,
        sendPasswordReset,
        resendVerificationEmail,
        reloadAuthUser,
        logout,
        refreshAccountState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
