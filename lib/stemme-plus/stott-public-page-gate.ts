/** Offentlig /stott skal kun rendres når donasjoner er slått på serveren. */
export function isStottPublicPageAvailable(donationsEnabled: boolean): boolean {
  return donationsEnabled;
}