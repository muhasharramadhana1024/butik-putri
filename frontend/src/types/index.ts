export type UserRole = 'CUSTOMER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED';
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PROCESSING'
  | 'PACKED'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type PaymentStatus =
  | 'UNAVAILABLE'
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUNDED';

export type ShipmentStatus =
  | 'NOT_SHIPPED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'DELIVERED';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  hasPassword?: boolean;
  hasGoogle?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isVisible: boolean;
  sortOrder: number;
  _count?: { products: number };
}

export interface ProductImage {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  colorHex: string | null;
  sku: string;
  stock: number;
  reservedStock: number;
  availableStock?: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  status: 'PENDING' | 'APPROVED' | 'HIDDEN';
  createdAt: string;
  user?: {
    id?: string;
    email?: string;
    profile?: { fullName: string; avatarUrl?: string | null } | null;
  };
  product?: { id: string; name: string; slug: string };
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  skuPrefix: string | null;
  description: string;
  regularPrice: string | number;
  discountPrice: string | number | null;
  isFeatured: boolean;
  isVisible: boolean;
  isNewArrival: boolean;
  soldCount: number;
  availableStock?: number;
  averageRating?: number;
  reviewCount?: number;
  category?: { id: string; name: string; slug: string };
  images: ProductImage[];
  variants: ProductVariant[];
  reviews?: ReviewItem[];
  relatedProducts?: Product[];
}

export interface CartItem {
  id: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  isAvailable: boolean;
  variant: {
    id: string;
    size: string;
    color: string;
    colorHex: string | null;
    sku: string;
  };
  product: {
    id: string;
    name: string;
    slug: string;
    regularPrice: number;
    discountPrice: number | null;
    imageUrl: string | null;
  };
}

export interface CartData {
  id: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  appliedVoucher: { code: string; description: string | null } | null;
  voucherError: string | null;
}

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  village: string;
  postalCode: string;
  streetAddress: string;
  deliveryInstructions: string | null;
  isDefault: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string;
  productNameSnapshot: string;
  variantSizeSnapshot: string;
  variantColorSnapshot: string;
  skuSnapshot: string;
  unitPriceSnapshot: string | number;
  quantity: number;
  lineTotal: string | number;
  review?: { id: string; rating: number } | null;
  product?: { slug: string; images: { imageUrl: string }[] };
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string | number;
  discountAmount: string | number;
  shippingCost: string | number;
  totalAmount: string | number;
  shippingRecipient: string;
  shippingPhone: string;
  shippingProvince: string;
  shippingCity: string;
  shippingDistrict: string;
  shippingVillage: string;
  shippingPostalCode: string;
  shippingStreet: string;
  shippingNotes: string | null;
  reservationExpiresAt: string;
  paidAt: string | null;
  createdAt: string;
  items: OrderItem[];
  payment?: {
    status: PaymentStatus;
    amount: string | number;
    currency: string;
  } | null;
  shipment?: {
    id: string;
    courierName: string | null;
    trackingNumber: string | null;
    shippingCost: string | number;
    status: ShipmentStatus;
    notes: string | null;
  } | null;
  user?: {
    id: string;
    email: string;
    profile?: { fullName: string; phone?: string | null } | null;
  };
}

export interface StoreSettings {
  storeName: string;
  logoUrl: string | null;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  storeAddress: string | null;
  defaultReservationHours: number;
  paymentGatewayEnabled: boolean;
  paymentGatewayProvider: string | null;
}
