import { Timestamp } from 'firebase/firestore';

export type UserRole = 'ADMIN' | 'TECHNICIAN';
export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DELETED';
export type PartStatus = 'SELECTED' | 'BOUGHT' | 'USED' | 'DAMAGED' | 'PENDING_RETURN';

export interface AppUser {
  uid: string;
  email: string;
  name: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Timestamp | any;
  updatedAt?: Timestamp | any;
}

export interface Vehicle {
  id: string;
  userId: string;
  make: string;
  model: string;
  year: number;
  engineOrTrim?: string;
  vinOrPlate?: string;
  createdAt?: Timestamp | any;
}

export interface SupplierOption {
  storeName: string;
  branch?: string;
  address: string;
  phone: string;
  website?: string;
  estimatedPrice: string;
  numericPrice: number;
  estimatedDistanceKm: number;
  availability?: string;
  isPreviousSupplier?: boolean;
}

export interface AISearchPartResult {
  name: string;
  partNumber: string;
  brand?: string;
  category: string;
  visualType?: string;
  storageGuide: string;
  supplierOptions: SupplierOption[];
}

export type AuditAction =
  | 'AI_SEARCH_SELECTED'
  | 'MANUAL_STOCK_ADDED'
  | 'MARKED_BOUGHT'
  | 'MARKED_USED'
  | 'MARKED_DAMAGED'
  | 'MARKED_PENDING_RETURN'
  | 'QUANTITY_ADJUSTED'
  | 'VEHICLE_ADDED'
  | 'VEHICLE_REMOVED'
  | 'USER_STATUS_CHANGED';

export interface InventoryPart {
  id: string;
  userId: string;
  userEmail?: string;
  vehicle: {
    id: string;
    make: string;
    model: string;
    year: number | string;
    engineOrTrim?: string;
    vinOrPlate?: string;
  };
  partDetails: {
    name: string;
    partNumber: string;
    brand?: string;
    category: string;
    visualType?: string;
    estimatedPrice: string;
    numericPrice?: number;
    storageGuide: string;
  };
  status: PartStatus;
  quantity: number;
  purchaseInfo?: {
    vendorName?: string;
    vendorAddress?: string;
    vendorPhone?: string;
    vendorWebsite?: string;
    distanceKm?: number;
    purchasedAt?: any;
  };
  usageInfo?: {
    usedAt?: any;
    trailDate?: string;
    trailPlace?: string;
    notes?: string;
  };
  returnInfo?: {
    flaggedAt?: any;
    reason?: string;
    notes?: string;
  };
  createdAt?: any;
  updatedAt?: any;
}

export interface AuditLog {
  id: string;
  partId?: string;
  userId: string;
  actorEmail: string;
  action: AuditAction;
  previousStatus?: string;
  newStatus: string;
  timestamp?: Timestamp | any;
  metadata: {
    whereBought?: string;
    partNumber?: string;
    vehicleSummary?: string;
    targetUserEmail?: string;
    notes?: string;
  };
}
