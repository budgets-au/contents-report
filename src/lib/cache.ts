/**
 * Cache tag helpers — import these anywhere you need to revalidate user data.
 * Call revalidateTag(userAssetsTag(userId)) after any asset mutation.
 */
export const userAssetsTag = (userId: string) => `assets-${userId}`;
export const userDataTag = (userId: string) => `user-${userId}`;
export const userWorklistTag = (userId: string) => `worklist-${userId}`;
export const userAuditsTag = (userId: string) => `audits-${userId}`;
