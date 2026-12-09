import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import {
  AISearchPartResult,
  AppUser,
  AuditAction,
  InventoryPart,
  PartStatus,
  SupplierOption,
  Vehicle,
} from '../types';

function resolveActor(user?: AppUser) {
  const uid = user?.uid || auth.currentUser?.uid;
  const email = user?.email || auth.currentUser?.email || '';
  if (!uid) {
    throw new Error('Cannot record audit trail: missing authenticated user ID.');
  }
  return { uid, email };
}

/**
 * Admin-only: Manually adds existing physical inventory items with full details
 * and atomically appends an immutable record to `audit_logs`.
 */
export async function addManualInventoryItem(params: {
  user: AppUser;
  vehicle: Vehicle;
  partDetails: {
    name: string;
    partNumber: string;
    brand?: string;
    category: string;
    visualType?: string;
    estimatedPrice: string;
    numericPrice: number;
    storageGuide: string;
  };
  status: PartStatus;
  quantity: number;
  purchaseInfo: {
    vendorName: string;
    vendorAddress?: string;
    vendorPhone?: string;
    vendorWebsite?: string;
    distanceKm?: number;
  };
  notes?: string;
}) {
  if (params.user.role !== 'ADMIN') {
    throw new Error('Only Administrators can manually add existing stock items.');
  }

  const { uid, email } = resolveActor(params.user);
  const batch = writeBatch(db);
  const partRef = doc(collection(db, 'inventory'));
  const auditRef = doc(collection(db, 'audit_logs'));

  const vehicleSummary = `${params.vehicle.year} ${params.vehicle.make} ${params.vehicle.model}`;
  const vendorName = params.purchaseInfo.vendorName.trim() || 'Existing Workshop Stock';

  const payload: Record<string, any> = {
    userId: uid,
    userEmail: email,
    vehicle: {
      id: params.vehicle.id || '',
      make: params.vehicle.make,
      model: params.vehicle.model,
      year: params.vehicle.year,
      engineOrTrim: params.vehicle.engineOrTrim || '',
      vinOrPlate: params.vehicle.vinOrPlate || '',
    },
    partDetails: {
      name: params.partDetails.name.trim(),
      partNumber: params.partDetails.partNumber.trim(),
      brand: (params.partDetails.brand || '').trim(),
      category: params.partDetails.category.trim() || 'General',
      visualType: params.partDetails.visualType || 'general',
      estimatedPrice:
        params.partDetails.estimatedPrice.trim() || `R ${(params.partDetails.numericPrice || 0).toFixed(2)}`,
      numericPrice: Number(params.partDetails.numericPrice) || 0,
      storageGuide:
        params.partDetails.storageGuide.trim() || 'Keep sealed in original box in a dry shelf location.',
    },
    status: params.status,
    quantity: Math.max(1, Number(params.quantity) || 1),
    purchaseInfo: {
      vendorName,
      vendorAddress: (params.purchaseInfo.vendorAddress || '').trim(),
      vendorPhone: (params.purchaseInfo.vendorPhone || '').trim(),
      vendorWebsite: (params.purchaseInfo.vendorWebsite || '').trim(),
      distanceKm: Number(params.purchaseInfo.distanceKm) || 0,
      ...(params.status === 'BOUGHT' || params.status === 'USED'
        ? { purchasedAt: serverTimestamp() }
        : {}),
    },
    ...(params.status === 'USED'
      ? {
        usageInfo: {
          usedAt: serverTimestamp(),
          notes: params.notes?.trim() || 'Recorded as already installed/used',
        },
      }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(partRef, payload);

  batch.set(auditRef, {
    partId: partRef.id,
    userId: uid,
    actorEmail: email,
    action: 'MANUAL_STOCK_ADDED' as AuditAction,
    newStatus: params.status,
    timestamp: serverTimestamp(),
    metadata: {
      whereBought: vendorName,
      partNumber: payload.partDetails.partNumber,
      vehicleSummary,
      notes:
        params.notes?.trim() ||
        `Admin manually recorded ${payload.quantity}x ${payload.partDetails.name} (${payload.partDetails.partNumber}) from ${vendorName}`,
    },
  });

  await batch.commit();
}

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
  const { uid, email } = resolveActor(params.user);
  const batch = writeBatch(db);
  const partRef = doc(collection(db, 'inventory'));
  const auditRef = doc(collection(db, 'audit_logs'));

  const vehicleSummary = `${params.vehicle.year} ${params.vehicle.make} ${params.vehicle.model}`;
  const vendorName = `${params.supplier.storeName}${params.supplier.branch ? ` (${params.supplier.branch})` : ''
    }`;

  const payload: Record<string, any> = {
    userId: uid,
    userEmail: email,
    vehicle: {
      id: params.vehicle.id || '',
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
      vendorName,
      vendorAddress: params.supplier.address || '',
      vendorPhone: params.supplier.phone || '',
      vendorWebsite: params.supplier.website || '',
      distanceKm: params.supplier.estimatedDistanceKm ?? 0,
      ...(params.initialStatus === 'BOUGHT' ? { purchasedAt: serverTimestamp() } : {}),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(partRef, payload);

  batch.set(auditRef, {
    partId: partRef.id,
    userId: uid,
    actorEmail: email,
    action: params.initialStatus === 'BOUGHT' ? 'MARKED_BOUGHT' : 'AI_SEARCH_SELECTED',
    newStatus: params.initialStatus,
    timestamp: serverTimestamp(),
    metadata: {
      whereBought: vendorName,
      partNumber: params.part.partNumber,
      vehicleSummary,
      notes: `Selected ${params.part.name} (${params.part.partNumber}) from ${vendorName} (${params.supplier.estimatedDistanceKm ?? 0} km)`,
    },
  });

  await batch.commit();
}


/**
 * Transitions an inventory item's lifecycle status (BOUGHT -> USED, or to DAMAGED / PENDING_RETURN).
 * If `affectedQuantity` is less than the item's current quantity, splits the affected units into
 * their own status record while keeping the remaining units in active stock.
 */
export async function transitionPartStatus(params: {
  user: AppUser;
  part: InventoryPart;
  newStatus: PartStatus;
  affectedQuantity?: number;
  whereBought?: string;
  notes?: string;
  trailDate?: string;
  trailPlace?: string;
}) {
  const { uid, email } = resolveActor(params.user);
  const currentQty = Math.max(1, Number(params.part.quantity) || 1);
  const moveQty = Math.min(
    currentQty,
    Math.max(1, Math.floor(Number(params.affectedQuantity) || currentQty))
  );
  const isPartialSplit = moveQty < currentQty;

  const batch = writeBatch(db);
  const partRef = doc(db, 'inventory', params.part.id);
  const auditRef = doc(collection(db, 'audit_logs'));

  let action: AuditAction = 'MARKED_USED';
  if (params.newStatus === 'BOUGHT') action = 'MARKED_BOUGHT';
  else if (params.newStatus === 'USED') action = 'MARKED_USED';
  else if (params.newStatus === 'DAMAGED') action = 'MARKED_DAMAGED';
  else if (params.newStatus === 'PENDING_RETURN') action = 'MARKED_PENDING_RETURN';

  const statusFields: Record<string, any> = {
    status: params.newStatus,
    updatedAt: serverTimestamp(),
  };

  if (params.newStatus === 'BOUGHT') {
    statusFields.purchaseInfo = {
      ...(params.part.purchaseInfo || {}),
      vendorName:
        params.whereBought || params.part.purchaseInfo?.vendorName || 'Local Supplier',
      purchasedAt: serverTimestamp(),
    };
  }

  if (params.newStatus === 'USED') {
    const resolvedTrailDate =
      params.trailDate?.trim() || new Date().toISOString().slice(0, 10);
    const resolvedTrailPlace =
      params.trailPlace?.trim() || params.part.purchaseInfo?.vendorAddress || 'Workshop';

    statusFields.usageInfo = {
      usedAt: serverTimestamp(),
      trailDate: resolvedTrailDate,
      trailPlace: resolvedTrailPlace,
      notes: params.notes?.trim() || 'Installed / put into trail/use',
    };
  }

  if (params.newStatus === 'DAMAGED') {
    statusFields.returnInfo = {
      flaggedAt: serverTimestamp(),
      reason: 'UNUSABLE',
      notes: params.notes?.trim() || `Flagged ${moveQty} unit(s) as DAMAGED / UNUSABLE`,
    };
  }

  if (params.newStatus === 'PENDING_RETURN') {
    statusFields.returnInfo = {
      flaggedAt: serverTimestamp(),
      reason: 'PENDING_RETURN',
      notes: params.notes?.trim() || `Flagged ${moveQty} unit(s) for supplier return`,
    };
  }

  let targetPartId = params.part.id;

  if (isPartialSplit) {
    // 1. Keep remaining healthy units in the original record
    batch.update(partRef, {
      quantity: currentQty - moveQty,
      updatedAt: serverTimestamp(),
    });

    // 2. Create a dedicated inventory record for the affected subset
    const splitRef = doc(collection(db, 'inventory'));
    targetPartId = splitRef.id;

    const { id: _ignoredId, ...clonedBase } = params.part;
    batch.set(splitRef, {
      ...clonedBase,
      ...statusFields,
      quantity: moveQty,
      createdAt: serverTimestamp(),
    });
  } else {
    // Update the entire record in-place
    const inPlaceUpdate: Record<string, any> = {
      status: params.newStatus,
      updatedAt: serverTimestamp(),
    };
    if (params.newStatus === 'BOUGHT') {
      inPlaceUpdate['purchaseInfo.vendorName'] =
        params.whereBought || params.part.purchaseInfo?.vendorName || 'Local Supplier';
      inPlaceUpdate['purchaseInfo.purchasedAt'] = serverTimestamp();
    }
    if (statusFields.usageInfo) inPlaceUpdate.usageInfo = statusFields.usageInfo;
    if (statusFields.returnInfo) inPlaceUpdate.returnInfo = statusFields.returnInfo;

    batch.update(partRef, inPlaceUpdate);
  }

  const vehicleSummary = `${params.part.vehicle?.year || ''} ${params.part.vehicle?.make || ''} ${params.part.vehicle?.model || ''
    }`.trim();

  const qtyPrefix = `[${moveQty} of ${currentQty} unit(s)] `;
  const trailSuffix =
    params.newStatus === 'USED'
      ? ` [Trail Date: ${params.trailDate?.trim() || new Date().toISOString().slice(0, 10)} | Place: ${params.trailPlace?.trim() || 'Unspecified'
      }]`
      : params.newStatus === 'DAMAGED'
        ? ' [FLAG: UNUSABLE]'
        : params.newStatus === 'PENDING_RETURN'
          ? ' [FLAG: PENDING RETURN]'
          : '';

  batch.set(auditRef, {
    partId: targetPartId,
    userId: uid,
    actorEmail: email,
    action,
    previousStatus: params.part.status,
    newStatus: params.newStatus,
    timestamp: serverTimestamp(),
    metadata: {
      whereBought: params.whereBought || params.part.purchaseInfo?.vendorName || '',
      partNumber: params.part.partDetails?.partNumber || '',
      vehicleSummary,
      notes:
        qtyPrefix +
        (params.notes?.trim() || `Status updated to ${params.newStatus}`) +
        trailSuffix,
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
  const { uid, email } = resolveActor(params.user);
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
    userId: uid,
    actorEmail: email,
    action: 'QUANTITY_ADJUSTED',
    previousStatus: params.part.status,
    newStatus: params.part.status,
    timestamp: serverTimestamp(),
    metadata: {
      partNumber: params.part.partDetails?.partNumber || '',
      vehicleSummary: `${params.part.vehicle?.year || ''} ${params.part.vehicle?.make || ''} ${params.part.vehicle?.model || ''
        }`.trim(),
      notes: `Quantity changed from ${params.part.quantity} to ${nextQty}`,
    },
  });

  await batch.commit();
}