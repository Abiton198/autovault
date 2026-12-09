import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Loader2, AlertTriangle } from 'lucide-react';
import { auth, db, isFirebaseConfigured } from './firebase/config';
import { syncUserProfile } from './services/userService';
import { AppUser } from './types';
import { LandingHero } from './components/LandingHero';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';

export function App() {
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!firebaseUser) {
        setAppUser(null);
        setLoading(false);
        return;
      }

      await syncUserProfile(firebaseUser);
      unsubProfile = onSnapshot(doc(db, 'users', firebaseUser.uid), (snap) => {
        if (snap.exists()) {
          setAppUser(snap.data() as AppUser);
        }
        setLoading(false);
      });
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-amber-400">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <>
      {!isFirebaseConfigured && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 px-4 py-2.5 text-center text-xs text-amber-200 flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Firebase credentials not detected. Copy <code>.env.example</code> to{' '}
            <code>.env</code> and add your <code>VITE_FIREBASE_*</code> keys before signing in.
          </span>
        </div>
      )}

      {appUser ? (
        <Dashboard user={appUser} />
      ) : (
        <LandingHero onOpenAuth={() => setShowAuthModal(true)} />
      )}

      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
    </>
  );
}

export default App;
