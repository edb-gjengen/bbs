import { useApolloClient } from "@apollo/client/react";

import { normalizeScan } from "../../scanner/normalize";
import { AllUsersDocument, UserByCardDocument } from "../../types";

/** Returns a function that finds the person a scanned card belongs to, or null. */
export const useCardLookup = () => {
  const client = useApolloClient();
  return async (code: string) => {
    const { data } = await client.query({
      query: UserByCardDocument,
      variables: { uid: normalizeScan(code) },
      fetchPolicy: "network-only",
    });
    const user = data?.userByCard;
    if (!user) return null;
    // They may have been created after this page was opened, and would be chosen without showing
    client.cache.updateQuery({ query: AllUsersDocument }, (everyone) =>
      everyone && !everyone.allUsers.some(({ id }) => id === user.id)
        ? { ...everyone, allUsers: [...everyone.allUsers, user] }
        : undefined,
    );
    return user;
  };
};
