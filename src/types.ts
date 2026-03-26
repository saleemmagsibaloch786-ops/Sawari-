export type UserRole = 'rider' | 'driver' | 'kalindar' | 'owner';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  phoneNumber?: string;
  ownerId?: string; // For drivers and kalindars linked to an owner
}

export interface Vehicle {
  id: string;
  name: string;
  numberPlate: string;
  type: 'Hiace' | 'Daewoo' | 'Coaster';
  capacity: number;
  ownerId: string;
}

export interface Trip {
  id: string;
  vehicleId: string;
  driverId: string;
  kalindarId: string;
  source: string;
  destination: string;
  departureTime: string;
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
  currentStop?: string;
  nextStop?: string;
  location?: {
    lat: number;
    lng: number;
  };
}

export interface Booking {
  id: string;
  tripId: string;
  riderId?: string;
  seatNumber: number;
  passengerName: string;
  passengerPhone: string;
  status: 'confirmed' | 'boarded' | 'cancelled';
  bookingType: 'app' | 'whatsapp' | 'call' | 'manual';
  price: number;
  createdAt: any;
}

export interface Expense {
  id: string;
  tripId: string;
  driverId: string;
  category: 'Fuel' | 'Toll' | 'Maintenance' | 'Meal' | 'Other';
  amount: number;
  description: string;
  timestamp: string;
}

export interface Review {
  id?: string;
  tripId: string;
  riderId: string;
  driverId: string;
  rating: number; // 1-5
  comment: string;
  createdAt: any;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'system' | 'alert';
  tripId?: string;
  createdAt: any;
  read: boolean;
}

export type Language = 'en' | 'ur';
