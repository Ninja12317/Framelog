import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { firestoreService } from '../services/firestoreService';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  signInWithGoogle: () => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);

      if (firebaseUser) {
        // Ensure Firestore profile doc exists in the background without blocking auth transition
        void firestoreService
          .ensureUserProfile({
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName,
            email: firebaseUser.email,
            photoURL: firebaseUser.photoURL,
          })
          .catch(() => {
            // Silently ignore if offline/rules reject initial background check; listeners handle updates
          });
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User> => {
    const credential = await signInWithPopup(auth, googleProvider);
    const signedInUser = credential.user;
    try {
      await firestoreService.ensureUserProfile({
        uid: signedInUser.uid,
        displayName: signedInUser.displayName,
        email: signedInUser.email,
        photoURL: signedInUser.photoURL,
      });
    } catch {
      // Allow sign-in to proceed smoothly even if Firestore is temporarily offline
    }
    return signedInUser;
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<User> => {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const signedInUser = credential.user;
    try {
      await firestoreService.ensureUserProfile({
        uid: signedInUser.uid,
        displayName: signedInUser.displayName,
        email: signedInUser.email,
        photoURL: signedInUser.photoURL,
      });
    } catch {
      // Allow sign-in to proceed smoothly even if Firestore is temporarily offline
    }
    return signedInUser;
  }, []);

  const signUpWithEmail = useCallback(
    async (fullName: string, email: string, password: string): Promise<User> => {
      const trimmedName = fullName.trim() || 'Creator';
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const newUser = credential.user;

      try {
        await updateProfile(newUser, { displayName: trimmedName });
      } catch {
        // Non-fatal if profile displayName update fails
      }

      try {
        await firestoreService.ensureUserProfile({
          uid: newUser.uid,
          displayName: trimmedName,
          email: newUser.email,
          photoURL: newUser.photoURL,
        });
      } catch {
        // Allow sign-up to proceed smoothly even if Firestore is temporarily offline
      }

      return newUser;
    },
    []
  );

  const resetPassword = useCallback(async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await signOut(auth);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      logout,
    }),
    [user, authLoading, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
