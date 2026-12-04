export interface CategoryResponseDto{
    id:number;
    name:string;
    imageUrl:string|null;
    description:string|null;
    isActive:boolean;
    displayOrder:number;
}