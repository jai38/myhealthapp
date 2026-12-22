// "Not now" on a waiting turning-18 claim, per account, for as long as the app runs. Kept in memory only: the next
// start of the app offers it again while the server still says it waits.
const dismissed = new Set<string>();

export const dismissClaimOffer = (userId: string): void => {
  dismissed.add(userId);
};
export const isClaimOfferDismissed = (userId: string): boolean => dismissed.has(userId);
/** The server says nothing waits any more: a later handover is offered again. */
export const clearClaimOffer = (userId: string): void => {
  dismissed.delete(userId);
};
