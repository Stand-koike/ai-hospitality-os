/** 紐付け解除で退避した記録用の内部ゲスト ID（スタッフ UI には出さない） */
export const DETACHED_GUEST_ID = "__detached__";

export function isDetachedGuestId(guestId: string | null | undefined): boolean {
  return guestId === DETACHED_GUEST_ID;
}

export function isStaffVisibleGuestId(guestId: string | null | undefined): boolean {
  return !!guestId && !isDetachedGuestId(guestId);
}