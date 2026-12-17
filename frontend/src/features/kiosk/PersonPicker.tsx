import clsx from "clsx";
import React, { useState } from "react";

import { PersonInitials } from "../../components/PersonInitials";
import type { AllUsersQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";
import styles from "./PersonPicker.module.css";

type User = AllUsersQuery["allUsers"][number];

type PersonPickerProps = {
  users: User[];
  showAll: boolean;
  onShowAll: (showAll: boolean) => void;
  onPick: (userId: string) => void;
  onNew: () => void;
  onClose: () => void;
};

const nameOf = (user: User) => `${user.firstName} ${user.lastName}`.trim();
const letterOf = (user: User) => nameOf(user).charAt(0).toLocaleUpperCase("nb");

/** For someone without their card: every person by name, narrowed by first letter (no keyboard needed). */
export const PersonPicker = ({
  users,
  showAll,
  onShowAll,
  onPick,
  onNew,
  onClose,
}: PersonPickerProps): React.JSX.Element => {
  const [letter, setLetter] = useState("");
  const letters = [...new Set(users.map(letterOf))].sort((a, b) => a.localeCompare(b, "nb"));
  const shown = letter ? users.filter((user) => letterOf(user) === letter) : users;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="person-picker-title">
      <div className={styles.dialog}>
        <header className={styles.header}>
          <h2 id="person-picker-title">Velg person</h2>
          <button type="button" className={clsx("primary", styles.new)} onClick={onNew}>
            + Ny person
          </button>
          <button type="button" onClick={() => onShowAll(!showAll)}>
            {showAll ? "Skjul inaktive" : "Vis alle"}
          </button>
          <button type="button" onClick={onClose}>
            Lukk
          </button>
        </header>
        <nav className={styles.letters} aria-label="Forbokstav">
          <button type="button" className={clsx({ [styles.current]: !letter })} onClick={() => setLetter("")}>
            Alle
          </button>
          {letters.map((each) => (
            <button
              type="button"
              key={each}
              className={clsx({ [styles.current]: letter === each })}
              onClick={() => setLetter(each)}
            >
              {each}
            </button>
          ))}
        </nav>
        <div className={styles.people}>
          {shown.map((user) => (
            <button type="button" key={user.id} className={styles.person} onClick={() => onPick(user.id)}>
              {user.profile?.image ? (
                <img className={styles.avatar} src={user.profile.image} alt="" draggable={false} />
              ) : (
                <PersonInitials person={user} className={styles.avatar} />
              )}
              <span className={styles.name}>{nameOf(user)}</span>
              <span className={styles.balance}>{formatCurrency(Number(user.profile?.balance) || 0)} kr</span>
            </button>
          ))}
          {shown.length === 0 && <p className={styles.empty}>Ingen her. Trykk «Vis alle» for inaktive.</p>}
        </div>
      </div>
    </div>
  );
};
