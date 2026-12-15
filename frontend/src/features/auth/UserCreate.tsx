import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { useMutation, useQuery } from "@apollo/client/react";
import React, { useState } from "react";

import styles from "./UserCreate.module.css";
import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { CreateUserDocument, ViewerDocument } from "../../types";
import { djangoUrl } from "../../utils/api";

const EMPTY = { firstName: "", lastName: "", email: "", cardUid: "", cardLabel: "" };

const LOGIN_URL = djangoUrl(`/accounts/login/?next=${encodeURIComponent("/users/create")}`);

/** Why the server refused, if that is something the person filling in the form can do something about. */
const refusal = (error: unknown) =>
  CombinedGraphQLErrors.is(error)
    ? error.errors.find(({ extensions }) =>
        ["EMAIL_TAKEN", "CARD_TAKEN", "STAFF_ONLY"].includes(String(extensions?.code)),
      )?.message
    : undefined;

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
  const { data: viewerData } = useQuery(ViewerDocument);
  const viewer = viewerData?.viewer;
  const { showToast } = useToast();

  useScan(({ code, role }) => {
    // If a field had focus, the reader typed the code into it too
    const untyped = (value: string) => (value.endsWith(code) ? value.slice(0, -code.length) : value);
    const isCard = role !== "barcode" && !!viewer?.isStaff;
    setPerson((current) => ({
      firstName: untyped(current.firstName),
      lastName: untyped(current.lastName),
      email: untyped(current.email),
      cardUid: isCard ? normalizeScan(code) : untyped(current.cardUid),
      cardLabel: untyped(current.cardLabel),
    }));
    if (role === "barcode") {
      showToast("Det var en strekkode. Hold et kort mot kortleseren.", "danger");
    } else if (!isCard) {
      showToast("Logg inn som administrator for å registrere kort.", "danger");
    }
  });

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const firstName = person.firstName.trim();
    const lastName = person.lastName.trim();
    const email = person.email.trim();
    const cardUid = person.cardUid.trim();
    if (!firstName || !lastName || !email) {
      setChecked(true);
      return;
    }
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
      {checked && !person[name].trim() && <span>Må fylles ut.</span>}
    </label>
  );

  return (
    <div>
      <h2>Opprett ny</h2>
      <form onSubmit={onSubmit} className={styles.form}>
        {field("firstName", "Fornavn")}
        {field("lastName", "Etternavn")}
        {field("email", "E-post", "email")}
        {viewer?.isStaff && (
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
        )}
        {viewer?.isStaff && (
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
        )}
        {viewer && !viewer.isStaff && (
          <p>
            <a href={LOGIN_URL}>Logg inn som administrator</a> for å legge til et kort med en gang.
          </p>
        )}
        <input type="submit" value="Opprett" disabled={creating} className="btn-primary" />
      </form>
    </div>
  );
};
export default UserCreate;
