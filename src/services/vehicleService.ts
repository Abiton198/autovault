import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { AppUser, Vehicle } from '../types';

/**
 * Registers a new vehicle in Firestore and appends an immutable audit log.
 */

export async function addUserVehicle(
  user: AppUser,
  vehicleData: Omit<Vehicle, 'id' | 'userId' | 'createdAt'>
) {
  if (!user?.uid) {
    throw new Error('addUserVehicle: user has no uid (check profile doc in users/)');
  }

  const batch = writeBatch(db);
  const vehicleRef = doc(collection(db, 'vehicles'));
  const auditRef = doc(collection(db, 'audit_logs'));

  const summary = `${vehicleData.year} ${vehicleData.make} ${vehicleData.model}`;

  batch.set(vehicleRef, {
    ...vehicleData,
    userId: user.uid,
    createdAt: serverTimestamp(),
  });

  batch.set(auditRef, {
    userId: user.uid,
    actorEmail: user.email,
    action: 'VEHICLE_ADDED',
    newStatus: 'REGISTERED',
    timestamp: serverTimestamp(),
    metadata: {
      vehicleSummary: summary,
      notes: `Added vehicle ${summary}${vehicleData.vinOrPlate ? ` (${vehicleData.vinOrPlate})` : ''}`,
    },
  });

  await batch.commit();
}

/**
 * Deletes a vehicle from Firestore and appends an immutable audit log.
 */
export async function removeUserVehicle(user: AppUser, vehicle: Vehicle) {
  const batch = writeBatch(db);
  const vehicleRef = doc(db, 'vehicles', vehicle.id);
  const auditRef = doc(collection(db, 'audit_logs'));

  const summary = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;

  batch.delete(vehicleRef);

  batch.set(auditRef, {
    userId: user.uid,
    actorEmail: user.email,
    action: 'VEHICLE_REMOVED',
    previousStatus: 'REGISTERED',
    newStatus: 'REMOVED',
    timestamp: serverTimestamp(),
    metadata: {
      vehicleSummary: summary,
      notes: `Removed vehicle ${summary}`,
    },
  });

  await batch.commit();
}
