import { useRef } from "react";

type UpNext = { productIds: string[]; userId?: string };

/**
 * What is scanned or tapped while a purchase or deposit is being sent. It belongs to the next one, which can't start
 * before the answer is here.
 */
export const useUpNext = () => {
  const next = useRef<UpNext>({ productIds: [] });
  const take = () => {
    const taken = next.current;
    next.current = { productIds: [] };
    return taken;
  };
  return {
    addProduct: (productId: string) => {
      next.current.productIds.push(productId);
    },
    setUser: (userId: string) => {
      next.current.userId = userId;
    },
    take,
    /** Forgets it, for when what was sent didn't go through. Returns what to tell about it, if there was anything. */
    drop: () => {
      const { productIds, userId } = take();
      return productIds.length || userId ? " Det du skannet i mellomtiden, må skannes på nytt." : "";
    },
  };
};
