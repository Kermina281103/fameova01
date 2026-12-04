/** Famenova.Shared/Dtos/Medicine/MedicineResponseDto.cs (Medicine inherits Product in the backend) */
export interface MedicineResponseDto {
  id: number;
  name: string;
  activeIngredient: string | null;
  dosageForm: string;
  concentration: string;
  requiresPrescription: boolean;
  price: number;
  description: string | null;
  /** Sum of the batch quantities, maintained by the backend (never edited directly) */
  stock: number;
  imageUrl: string | null;
  isDeleted: boolean;
  categoryName: string;
  variantLabel: string | null;
  variants: MedicineVariantDto[];
}

/** Famenova.Shared/Dtos/Medicine/MedicineVariantDto.cs */
export interface MedicineVariantDto {
  id: number;
  variantLabel: string;
  price: number;
  stock: number;
  concentration: string | null;
  requiresPrescription: boolean;
}

/** Famenova.Shared/Dtos/MedicineBatch/MedicineBatchResponseDto.cs */
export interface MedicineBatchDto {
  id: number;
  batchNumber: string;
  /** "2027-05-31T00:00:00" */
  expiryDate: string;
  quantity: number;
  medicineId: number;
  medicineName: string;
  /** Purchase cost of one unit (D5). null = not recorded -> sales from this batch have no profit */
  unitCost: number | null;
}

/** MedicineSpecification sort values (lower-case) */
export type MedicineSort = '' | 'namedesc' | 'price' | 'pricedesc' | 'stockdesc';

/** GET /api/Medicine?search&categoryId&requiresPrescription&sort&pageIndex&pageSize */
export interface MedicineQuery {
  pageIndex: number;
  pageSize: number;
  search?: string;
  categoryId?: number | null;
  requiresPrescription?: boolean | null;
  sort?: MedicineSort;
}

/** MedicineBatchSpecification sort values */
export type BatchSort = '' | 'expirydate' | 'expirydatedesc' | 'batchnumberdesc' | 'medicineid';

/** GET /api/MedicineBatch?search&medicineId&sort&pageIndex&pageSize */
export interface BatchQuery {
  pageIndex: number;
  pageSize: number;
  search?: string;
  medicineId?: number | null;
  sort?: BatchSort;
}

/** Fields of CreateMedicineDto / UpdateMedicineDto (multipart) */
export interface MedicineFormValue {
  name: string;
  price: number;
  categoryId: number;
  dosageForm: string;
  concentration: string;
  activeIngredient: string;
  requiresPrescription: boolean;
  description: string;
  /** Create: null = none. Update: null = no change, 0 = remove from the group */
  productGroupId: number | null;
  variantLabel: string;
  image: File | null;
}

/** CreateMedicineBatchDto / UpdateMedicineBatchDto */
export interface BatchFormValue {
  batchNumber: string;
  /** yyyy-MM-dd */
  expiryDate: string;
  quantity: number;
  /** Purchase cost of one unit; null = not recorded */
  unitCost: number | null;
}

/** A batch is "expiring" when it expires within this many days */
export const EXPIRY_WARNING_DAYS = 60;
/** A medicine is "low stock" at or under this quantity */
export const LOW_STOCK_THRESHOLD = 10;
