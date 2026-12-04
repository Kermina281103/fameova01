export interface ProductResponseDto{
    id:number;
    name:string;
    price:number;
    description:string|null;
    stock:number;
    imageUrl:string|null;
    isDeleted:boolean;
    categoryName:string;
    variantLabel:string|null;
    variants:ProductVariantDto[];
    /** true for medicines (Medicine inherits Product in the backend) */
    isMedicine?:boolean;
    /** Admin only (the API clears it for everyone else). null = not recorded */
    purchaseCost?:number|null;
}
export interface ProductVariantDto {
  id: number;
  variantLabel: string | null;
  price: number;
  stock: number;
}
export type ProductSort=''|'name'|'name'|'namedesc'|'price'|'pricedesc';

export interface ProductQuery{
    pageIndex:number;
    pageSize:number;
    search?:string;
    categoryId?:number|null;
    sort?:ProductSort;
}