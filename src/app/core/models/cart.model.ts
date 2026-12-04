export interface CartDto {
  id: string | null;
  cartItems: CartItemDto[];
}
export interface CartItemDto {
  id: number;
  productName: string;
  pictureUrl: string | null;
  price: number;
  quantity: number;
  categoryName: string | null;
}