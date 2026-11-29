export interface User { id: string; username: string; firstName: string; lastName: string; avatarColor: string; bio: string }
export interface Me extends User { email: string; favoriteCars: string[]; favoriteParts: string[]; following: string[] }
export interface Car {
  id: string; vin: string; make: string; model: string; year: number; color?: string; mileage: number;
  condition: "NEW" | "USED"; price: number; status: "AVAILABLE" | "SOLD" | "IN SERVICE" | "RESERVED";
  engine: "GASOLINE" | "ELECTRIC"; country?: string; ratingAvg: number; ratingCount: number;
}
export interface Part { id: string; name: string; description?: string; manufacturer?: string; unitPrice: number; stockQuantity: number; ratingAvg: number; ratingCount: number }
export interface Post {
  id: string; kind: "experience" | "checkin" | "recommendation" | "purchase" | "parts"; text: string; imageUrl?: string;
  carId?: string; carLabel?: string; carVin?: string; checkIn?: { place: string; lat?: number; lon?: number };
  likeCount: number; likedByMe: boolean; commentCount: number; createdAt: string; author: User;
}
export interface Comment { id: string; text: string; createdAt: string; author: User }
export interface Review { id: string; rating: number; text: string; createdAt: string; author: User }
export interface Profile {
  user: User; city?: string; state?: string; followerCount: number; followingCount: number; isFollowing: boolean;
  purchases: { id: string; carId: string; saleDate: string; salePrice: number; make: string; model: string; year: number; vin: string }[];
  partOrders: { id: string; total: number; createdAt: string; items: { partName: string; manufacturer: string; quantity: number; unitPrice: number }[] }[];
  favoriteCars: Car[]; favoriteParts: Part[]; posts: Post[];
}
