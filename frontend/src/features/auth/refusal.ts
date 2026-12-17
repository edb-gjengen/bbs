import { CombinedGraphQLErrors } from "@apollo/client/errors";

/** Why the server refused to create a person, if that is something the one adding them can do something about. */
export const refusal = (error: unknown) =>
  CombinedGraphQLErrors.is(error)
    ? error.errors.find(({ extensions }) =>
        ["EMAIL_TAKEN", "CARD_TAKEN", "STAFF_ONLY"].includes(String(extensions?.code)),
      )?.message
    : undefined;
