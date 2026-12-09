import { useApolloClient } from "@apollo/client/react";

import { normalizeScan } from "../../scanner/normalize";
import { UserByCardDocument } from "../../types";

/** Returns a function that finds the person a scanned card belongs to, or null. */
export const useCardLookup = () => {
  const client = useApolloClient();
  return async (code: string) => {
    const { data } = await client.query({
      query: UserByCardDocument,
      variables: { uid: normalizeScan(code) },
      fetchPolicy: "network-only",
    });
    return data?.userByCard ?? null;
  };
};
