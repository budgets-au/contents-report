/**
 * Single source of truth for asset sort → Prisma orderBy.
 * Used by: assets page, assets API route, asset detail getNeighbors.
 */
export function buildOrderBy(sort: string): Record<string, unknown>[] {
  switch (sort) {
    case "name-asc":      return [{ name: "asc" }];
    case "name-desc":     return [{ name: "desc" }];
    case "cost-desc":     return [{ purchasePrice: "desc" }];
    case "cost-asc":      return [{ purchasePrice: "asc" }];
    case "date-asc":      return [{ createdAt: "asc" }];
    case "location-asc":  return [{ location: { sort: "asc",  nulls: "last" } }, { name: "asc" }];
    case "location-desc": return [{ location: { sort: "desc", nulls: "last" } }, { name: "asc" }];
    default:              return [{ createdAt: "desc" }]; // date-desc
  }
}
