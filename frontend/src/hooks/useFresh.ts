import { useQuery } from "@apollo/client/react";

import { AllProductsDocument, AllUsersDocument } from "../types";

/*
 * Everyone, and everything for sale. What was there before stays while it's fetched again, and when that fails,
 * so that a moment without network doesn't empty a page someone is using.
 */

type Options = {
  /** How often to look for changes while the page is open, for pages that stay open all evening. */
  pollInterval?: number;
};

export const useAllUsers = (options: Options = {}) => {
  const { data, previousData, loading, error, refetch } = useQuery(AllUsersDocument, options);
  const users = (data ?? previousData)?.allUsers;
  return { users, loading: loading && !users, error: users ? undefined : error, refetch };
};

export const useAllProducts = (options: Options = {}) => {
  const { data, previousData, loading, refetch } = useQuery(AllProductsDocument, options);
  const products = (data ?? previousData)?.allProducts;
  return { products, loading: loading && !products, refetch };
};
