import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase/config';
import { AppUser, UserStatus } from '../types';

/**
 * Ensures a Firestore profile exists for an authenticated Firebase user.
 * The very first user in the database is automatically granted ADMIN + ACTIVE status.
 * Subsequent users start as PENDING until an Admin approves them.
 */
export async function syncUserProfile(firebaseUser: User, customName?: string): Promise<AppUser> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    return snap.data() as AppUser;
  }

  // Check if any users exist yet to bootstrap the first Admin
  const existingUsersSnap = await getDocs(query(collection(db, 'users'), limit(1)));
  const isFirstUser = existingUsersSnap.empty;
  const resolvedName =
    customName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Operator';

  const newUser: AppUser = {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    name: resolvedName,
    displayName: resolvedName,
    photoURL: firebaseUser.photoURL || '',
    role: isFirstUser ? 'ADMIN' : 'TECHNICIAN',
    status: isFirstUser ? 'ACTIVE' : 'PENDING',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(userRef, newUser);
  return newUser;
}

/**
 * Admin governance action: Approve, Suspend, or Soft-Delete a user and log to immutable audit_logs.
 */
export async function updateUserAccountStatus(params: {
  adminUser: AppUser;
  targetUser: AppUser;
  newStatus: UserStatus;
}) {
  const batch = writeBatch(db);
  const targetRef = doc(db, 'users', params.targetUser.uid);
  const auditRef = doc(collection(db, 'audit_logs'));

  batch.update(targetRef, {
    status: params.newStatus,
    updatedAt: serverTimestamp(),
  });

  batch.set(auditRef, {
    userId: params.adminUser.uid,
    actorEmail: params.adminUser.email,
    action: 'USER_STATUS_CHANGED',
    previousStatus: params.targetUser.status,
    newStatus: params.newStatus,
    timestamp: serverTimestamp(),
    metadata: {
      targetUserEmail: params.targetUser.email,
      notes: `Admin ${params.adminUser.email} updated ${params.targetUser.email} to ${params.newStatus}`,
    },
  });

  await batch.commit();
}
