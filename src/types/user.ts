/**
 * Address payload sourced from the Google new Places API.
 */
export interface PrimaryAddress {
  placeId: string;
  formattedAddress: string;
  displayName?: string;
  location?: { lat: number; lng: number };
  addressComponents?: Array<{
    longText: string;
    shortText: string;
    types: string[];
  }>;
}

/**
 * The `primary` profile sub-document.
 */
export interface PrimaryInfo {
  name: { first: string; last: string };
  address: PrimaryAddress | null;
  phoneNumbers: string[];
  emailAddress: string;
}

/**
 * The canonical RegisteredUsers document returned by the backend.
 */
export interface RegisteredUser {
  userId: string;
  email: string;
  registeredAt?: string;
  lastVerifiedAt?: string;
  updatedAt?: string;
  primary?: PrimaryInfo;
}