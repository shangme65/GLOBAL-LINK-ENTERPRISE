// Category names used by the live rate service (Easyship).
export const ITEM_CATEGORIES = {
  documents: "Documents",
  fashion: "Clothing and shoes",
  health_beauty: "Health and beauty",
  dry_food_supplements: "Dry food and supplements",
  books_collectibles: "Books and collectibles",
  home_decor: "Home decor",
  home_appliances: "Home appliances",
  toys: "Toys",
  sport_leisure: "Sport and leisure",
  bags_luggages: "Bags and luggage",
  jewelry: "Jewelry",
  watches: "Watches",
  mobile_phones: "Mobile phones",
  tablets: "Tablets",
  computers_laptops: "Computers and laptops",
  cameras: "Cameras",
  audio_video: "Audio and video",
  accessory_no_battery: "Accessories without a battery",
  accessory_with_battery: "Accessories with a battery",
  pet_accessory: "Pet accessories",
} as const;

export type ItemCategory = keyof typeof ITEM_CATEGORIES;

export const itemCategoryKeys = Object.keys(ITEM_CATEGORIES) as [
  ItemCategory,
  ...ItemCategory[],
];
