import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  AISearchPartResult,
  AppUser,
  AuditAction,
  InventoryPart,
  PartStatus,
  SupplierOption,
  Vehicle,
} from '../types';

/**
 * Saves a selected AI-discovered part + chosen local supplier into Firestore `inventory`
 * and atomically records an append-only entry in `audit_logs`.
 */
export async function saveSelectedPartToInventory(params: {
  user: AppUser;
  vehicle: Vehicle;
  part: AISearchPartResult;
  supplier: SupplierOption;
  initialStatus: 'SELECTED' | 'BOUGHT';
  quantity?: number;
}) {
  const batch = writeBatch(db);
  const partRef = doc(collection(db, 'inventory'));
  const auditRef = doc(collection(db, 'audit_logs'));

  const vehicleSummary = `${params.vehicle.year} ${params.vehicle.make} ${params.vehicle.model}`;

  const payload: Record<string, any> = {
    userId: params.user.uid,
    userEmail: params.user.email,
    vehicle: {
      id: params.vehicle.id,
      make: params.vehicle.make,
      model: params.vehicle.model,
      year: params.vehicle.year,
      engineOrTrim: params.vehicle.engineOrTrim || '',
      vinOrPlate: params.vehicle.vinOrPlate || '',
    },
    partDetails: {
      name: params.part.name,
      partNumber: params.part.partNumber,
      brand: params.part.brand || '',
      category: params.part.category,
      visualType: params.part.visualType || 'general',
      estimatedPrice: params.supplier.estimatedPrice,
      numericPrice: params.supplier.numericPrice || 0,
      storageGuide: params.part.storageGuide,
    },
    status: params.initialStatus,
    quantity: params.quantity || 1,
    purchaseInfo: {
      vendorName: `${params.supplier.storeName}${params.supplier.branch ? ` (${params.supplier.branch})` : ''}`,
      vendorAddress: params.supplier.address,
      vendorPhone: params.supplier.phone,
      vendorWebsite: params.supplier.website || '',
      distanceKm: params.supplier.estimatedDistanceKm,
      ...(params.initialStatus === 'BOUGHT' ? { purchasedAt: serverTimestamp() } : {}),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(partRef, payload);

  batch.set(auditRef, {
    partId: partRef.id,
    userId: params.user.uid,
    actorEmail: params.user.email,
    action: params.initialStatus === 'BOUGHT' ? 'MARKED_BOUGHT' : 'AI_SEARCH_SELECTED',
    newStatus: params.initialStatus,
    timestamp: serverTimestamp(),
    metadata: {
      whereBought: payload.purchaseInfo.vendorName,
      partNumber: params.part.partNumber,
      vehicleSummary,
      notes: `Selected ${params.part.name} (${params.part.partNumber}) from ${payload.purchaseInfo.vendorName} (${params.supplier.estimatedDistanceKm} km)`,
    },
  });

  await batch.commit();
}

/**
 * Transitions an inventory item's lifecycle status (SELECTED -> BOUGHT -> USED)
 * and atomically appends to `audit_logs`.
 */
export async function transitionPartStatus(params: {
  user: AppUser;
  part: InventoryPart;
  newStatus: PartStatus;
  whereBought?: string;
  notes?: string;
}) {
  const batch = writeBatch(db);
  const partRef = doc(db, 'inventory', params.part.id);
  const auditRef = doc(collection(db, 'audit_logs'));

  const action: AuditAction =
    params.newStatus === 'BOUGHT' ? 'MARKED_BOUGHT' : 'MARKED_USED';

  const updateData: Record<string, any> = {
    status: params.newStatus,
    updatedAt: serverTimestamp(),
  };

  if (params.newStatus === 'BOUGHT') {
    updateData['purchaseInfo.vendorName'] =
      params.whereBought || params.part.purchaseInfo?.vendorName || 'Local Supplier';
    updateData['purchaseInfo.purchasedAt'] = serverTimestamp();
  }

  if (params.newStatus === 'USED') {
    updateData.usageInfo = {
      usedAt: serverTimestamp(),
      notes: params.notes || 'Installed on vehicle',
    };
  }

  batch.update(partRef, updateData);

  batch.set(auditRef, {
    partId: params.part.id,
    userId: params.user.uid,
    actorEmail: params.user.email,
    action,
    previousStatus: params.part.status,
    newStatus: params.newStatus,
    timestamp: serverTimestamp(),
    metadata: {
      whereBought: params.whereBought || params.part.purchaseInfo?.vendorName || '',
      partNumber: params.part.partDetails.partNumber,
      vehicleSummary: `${params.part.vehicle.year} ${params.part.vehicle.make} ${params.part.vehicle.model}`,
      notes: params.notes || `Updated status to ${params.newStatus}`,
    },
  });

  await batch.commit();
}

/**
 * Adjusts stock quantity on an inventory item and logs the delta to `audit_logs`.
 */
export async function adjustPartQuantity(params: {
  user: AppUser;
  part: InventoryPart;
  delta: number;
}) {
  const nextQty = Math.max(0, params.part.quantity + params.delta);
  const batch = writeBatch(db);
  const partRef = doc(db, 'inventory', params.part.id);
  const auditRef = doc(collection(db, 'audit_logs'));

  batch.update(partRef, {
    quantity: nextQty,
    updatedAt: serverTimestamp(),
  });

  batch.set(auditRef, {
    partId: params.part.id,
    userId: params.user.uid,
    actorEmail: params.user.email,
    action: 'QUANTITY_ADJUSTED',
    previousStatus: params.part.status,
    newStatus: params.part.status,
    timestamp: serverTimestamp(),
    metadata: {
      partNumber: params.part.partDetails.partNumber,
      vehicleSummary: `${params.part.vehicle.year} ${params.part.vehicle.make} ${params.part.vehicle.model}`,
      notes: `Quantity changed from ${params.part.quantity} to ${nextQty}`,
    },
  });

  await batch.commit();
}
