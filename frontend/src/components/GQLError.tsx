import type { ErrorLike } from "@apollo/client";
import { CombinedGraphQLErrors } from "@apollo/client/errors";

import styles from "./GQLError.module.css";

export const GQLError = ({ error }: { error: ErrorLike }) => {
  if (error instanceof CombinedGraphQLErrors && error.errors.length === 1) {
    const single = error.errors[0];
    if (single?.extensions?.code === "NOT_FOUND") {
      const isPerson = single.extensions.model === "User";
      return (
        <div className={styles.errorMessage}>{isPerson ? "Fant ikke personen." : "Fant ikke det du leter etter."}</div>
      );
    }
  }
  return <div className={styles.errorMessage}>Noe gikk galt.</div>;
};
