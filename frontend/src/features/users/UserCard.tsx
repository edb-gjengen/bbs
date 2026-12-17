import clsx from "clsx";
import React, { MouseEventHandler } from "react";

import { PersonInitials } from "../../components/PersonInitials";
import { AllUsersQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";
import styles from "./UserCard.module.css";

type UserCardProps = {
  user: AllUsersQuery["allUsers"][0] | null;
  onUser: MouseEventHandler;
  active: boolean;
};

/** If user is null, then it's the special external user */
export const UserCard = ({ user, onUser, active = false }: UserCardProps): React.JSX.Element => {
  const classes = clsx(styles.user, { [styles.active]: active });
  const userBalanceString = formatCurrency(Number(user?.profile?.balance));
  return (
    <button
      className={classes}
      onClick={onUser}
      type="button"
      aria-pressed={active}
      title={user?.firstName || "Ekstern"}
    >
      <div className={styles.avatarWrap}>
        {user?.profile?.image && (
          <img src={user.profile?.image} alt={`Profilbilde av ${user.firstName}`} className={styles.avatar} />
        )}
        {user && !user.profile?.image && <PersonInitials person={user} className={styles.avatar} />}
        {!user && (
          <span className={styles.avatar}>
            <span className={styles.noAvatar} />
          </span>
        )}
      </div>
      <div className={styles.meta}>
        {user?.firstName || "Ekstern"}
        <span className={styles.balance}>{userBalanceString}</span>
      </div>
    </button>
  );
};
