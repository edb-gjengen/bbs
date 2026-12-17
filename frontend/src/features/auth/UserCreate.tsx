import { useMutation } from "@apollo/client/react";
import React, { useState } from "react";

import { useAllUsers } from "../../hooks/useFresh";
import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { CreateUserDocument } from "../../types";
import { namesake } from "../kiosk/newPerson";
import styles from "./UserCreate.module.css";
import { refusal } from "./refusal";

const EMPTY = { firstName: "", lastName: "", email: "", cardUid: "", cardLabel: "" };

const UserCreate = () => {
  const [person, setPerson] = useState(EMPTY);
  /** Whether to point out the empty fields: not before someone has tried to submit the form. */
  const [checked, setChecked] = useState(false);
  const [createUser, { loading: creating }] = useMutation(CreateUserDocument, {
    // So that the new person is there to choose on the other pages
    update: (cache) => {
      cache.evict({ fieldName: "allUsers" });
    },
  });
  const { showToast } = useToast();
  const { users } = useAllUsers();
  const taken = namesake(users ?? [], person.firstName, person.lastName);

  useScan(({ code, role }) => {
    // If a field had focus, the reader typed the code into it too
    const untyped = (value: string) => (value.endsWith(code) ? value.slice(0, -code.length) : value);
    const isCard = role !== "barcode";
    setPerson((current) => ({
      firstName: untyped(current.firstName),
      lastName: untyped(current.lastName),
      email: untyped(current.email),
      cardUid: isCard ? normalizeScan(code) : untyped(current.cardUid),
      cardLabel: untyped(current.cardLabel),
    }));
    if (!isCard) showToast("Det var en strekkode. Hold et kort mot kortleseren.", "danger");
  });

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const firstName = person.firstName.trim();
    const lastName = person.lastName.trim();
    const email = person.email.trim();
    const cardUid = person.cardUid.trim();
    if (!firstName || !lastName) {
      setChecked(true);
      return;
    }
    if (taken) return;
    try {
      await createUser({ variables: { firstName, lastName, email, cardUid, cardLabel: person.cardLabel } });
    } catch (error) {
      console.error("Creating a person failed", error);
      showToast(refusal(error) ?? "Kunne ikke opprette personen. Prøv igjen.", "danger");
      return;
    }
    showToast(`${firstName} ${lastName} er opprettet${cardUid ? ", og kortet er registrert" : ""}.`);
    setPerson(EMPTY);
    setChecked(false);
  };

  const hasCard = person.cardUid.trim() !== "";

  const field = (name: "firstName" | "lastName" | "email", label: string, type = "text") => (
    <label>
      {label}
      <input
        name={name}
        type={type}
        value={person[name]}
        onChange={({ target }) => setPerson((current) => ({ ...current, [name]: target.value }))}
      />
      {checked && name !== "email" && !person[name].trim() && <span>Må fylles ut.</span>}
    </label>
  );

  return (
    <div>
      <h2>Opprett ny</h2>
      <form onSubmit={onSubmit} className={styles.form}>
        {field("firstName", "Fornavn")}
        {field("lastName", "Etternavn")}
        {taken && (
          <p role="alert">
            Det finnes allerede en person som heter {taken.firstName} {taken.lastName}. Legg til noe som skiller dere,
            som et mellomnavn eller en forbokstav.
          </p>
        )}
        {field("email", "E-post (valgfritt)", "email")}
        <label>
          Kort (valgfritt)
          <input
            name="cardUid"
            value={person.cardUid}
            onChange={({ target }) => setPerson((current) => ({ ...current, cardUid: target.value }))}
            placeholder="Skann, eller skriv inn ID-en"
            autoComplete="off"
            maxLength={64}
          />
        </label>
        <label>
          Beskrivelse av kortet (valgfritt)
          <input
            name="cardLabel"
            value={person.cardLabel}
            onChange={({ target }) => setPerson((current) => ({ ...current, cardLabel: target.value }))}
            placeholder={hasCard ? "F.eks. studentkort" : "Legg til et kort først"}
            disabled={!hasCard}
            maxLength={64}
          />
        </label>
        <input type="submit" value="Opprett" disabled={creating || !!taken} className="btn-primary" />
      </form>
    </div>
  );
};
export default UserCreate;
