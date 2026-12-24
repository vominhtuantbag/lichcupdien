/** Giới hạn địa điểm yêu thích theo gói. Hiện tại app dùng bản miễn phí. */
export const MAX_FAVORITE_LOCATIONS_FREE = 2;
export const MAX_FAVORITE_LOCATIONS_VIP = 5;
export const MAX_FAVORITE_LOCATIONS = MAX_FAVORITE_LOCATIONS_FREE;

export const FREE_FAVORITE_LIMIT_MESSAGE =
  'Tối đa 2 địa điểm ở bản miễn phí (nâng cấp VIP để thêm đến 5 địa điểm).';

export function visibleFavoriteLocations<T>(items: T[]): T[] {
  return items.slice(0, MAX_FAVORITE_LOCATIONS);
}

export function canAddFavoriteLocation(count: number): boolean {
  return count < MAX_FAVORITE_LOCATIONS;
}
