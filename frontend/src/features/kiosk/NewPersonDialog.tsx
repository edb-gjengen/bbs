import { useMutation } from "@apollo/client/react";
import clsx from "clsx";
import React, { useState } from "react";

import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { AllUsersDocument, CreateUserDocument } from "../../types";
import type { AllUsersQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { refusal } from "../auth/refusal";
import kasseStyles from "./Kasse.module.css";
import styles from "./NewPerson.module.css";
import { KEYBOARD, alreadyHere, namesake, splitName, typeLetter } from "./newPerson";
import { balanceOf, fullName } from "./useKasse";

type User = AllUsersQuery["allUsers"][number];

type NewPersonProps = {
  people: User[];
  onDone: (user: User) => void;
  onClose: () => void;
};

/** Suggestions that fit on one row. */
const MAX_FOUND = 3;

/** Keeps the cursor in the name field, also for a keyboard that is plugged in. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

/** Adds someone who is at the bar now, by name alone. The rest can be filled in later, in the Django admin. */
export const NewPerson = ({ people, onDone, onClose }: NewPersonProps): React.JSX.Element => {
  const [name, setName] = useState("");
  const [card, setCard] = useState("");
  const { showToast } = useToast();
  const [createUser, { loading: creating, client }] = useMutation(CreateUserDocument);
  const { firstName, lastName } = splitName(name);
  const found = alreadyHere(people, name).slice(0, MAX_FOUND);
  const taken = namesake(people, firstName, lastName);

  useScan(({ code, role }) => {
    // A reader that works as a keyboard has typed the code into the field too
    setName((current) => (current.endsWith(code) ? current.slice(0, -code.length) : current));
    if (role === "barcode") showToast("Det var en strekkode. Hold et kort mot kortleseren.", "danger");
    else setCard(normalizeScan(code));
  });

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!firstName || taken || creating) return;
    let user;
    try {
      const { data } = await createUser({
        variables: { firstName, lastName, email: "", cardUid: card },
        // So that they can be chosen at once
        update: (cache, { data }) => {
          if (!data) return;
          cache.updateQuery({ query: AllUsersDocument }, (everyone) =>
            everyone ? { ...everyone, allUsers: [...everyone.allUsers, data.createUser] } : undefined,
          );
        },
      });
      user = data?.createUser;
    } catch (error) {
      console.error("Creating a person failed", error);
      showToast(refusal(error) ?? "Kunne ikke legge til personen. Prøv igjen.", "danger");
      // If it went through after all, they show up among those who are already here
      void client.refetchQueries({ include: [AllUsersDocument] });
      return;
    }
    if (!user) return;
    showToast(`${fullName(user)} er lagt til${card ? ", med kort" : ""}.`);
    onDone(user);
  };

  return (
    <div className={kasseStyles.backdrop} role="dialog" aria-modal="true" aria-labelledby="new-person-title">
      <form className={styles.dialog} onSubmit={onSubmit}>
        <h2 id="new-person-title">Ny person</h2>
        <input
          className={styles.name}
          value={name}
          onChange={({ target }) => setName(target.value)}
          placeholder="Fornavn og etternavn"
          aria-label="Navn"
          autoComplete="off"
          autoFocus
          // The keyboard is below
          inputMode="none"
          maxLength={100}
        />
        <div className={styles.found}>
          {taken ? (
            <span className={kasseStyles.muted}>
              Navnet er tatt. Er det denne, eller legg til noe som skiller dere?
            </span>
          ) : (
            found.length > 0 && <span className={kasseStyles.muted}>Er det en av disse?</span>
          )}
          {found.map((person) => (
            <button type="button" key={person.id} onClick={() => onDone(person)}>
              {fullName(person)} <small>{formatCurrency(balanceOf(person))} kr</small>
            </button>
          ))}
        </div>
        <div className={styles.keyboard} onMouseDown={keepFocus}>
          {KEYBOARD.map((row, index) => (
            <div key={row[0]} className={styles.row}>
              {row.map((letter) => (
                <button type="button" key={letter} onClick={() => setName((current) => typeLetter(current, letter))}>
                  {letter}
                </button>
              ))}
              {index === KEYBOARD.length - 1 && (
                <button
                  type="button"
                  className={styles.wide}
                  onClick={() => setName((current) => current.slice(0, -1))}
                  aria-label="Slett siste bokstav"
                >
                  ⌫
                </button>
              )}
            </div>
          ))}
          <button type="button" className={styles.space} onClick={() => setName((current) => `${current} `)}>
            Mellomrom
          </button>
        </div>
        <div className={styles.card} onMouseDown={keepFocus}>
          {card ? (
            <>
              <span>
                Kort: <strong>{card}</strong>
              </span>
              <button type="button" onClick={() => setCard("")}>
                Fjern kortet
              </button>
            </>
          ) : (
            <span className={kasseStyles.muted}>Skann et kort for å koble det til personen (valgfritt).</span>
          )}
        </div>
        <div className={kasseStyles.actions}>
          <button type="button" onClick={onClose}>
            Avbryt
          </button>
          <button
            type="submit"
            className={clsx("primary", kasseStyles.big)}
            disabled={!firstName || !!taken || creating}
          >
            {creating ? "Legger til …" : "Legg til"}
          </button>
        </div>
      </form>
    </div>
  );
};
