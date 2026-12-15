import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { useMutation } from "@apollo/client/react";
import React, { useState } from "react";

import styles from "./UserCreate.module.css";
import { useToast } from "../../hooks/useToast";
import { CreateUserDocument } from "../../types";

const EMPTY = { firstName: "", lastName: "", email: "" };

const emailTaken = (error: unknown) =>
  CombinedGraphQLErrors.is(error) && error.errors.some(({ extensions }) => extensions?.code === "EMAIL_TAKEN");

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

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const firstName = person.firstName.trim();
    const lastName = person.lastName.trim();
    const email = person.email.trim();
    if (!firstName || !lastName || !email) {
      setChecked(true);
      return;
    }
    try {
      await createUser({ variables: { firstName, lastName, email } });
    } catch (error) {
      console.error("Creating a person failed", error);
      showToast(
        emailTaken(error)
          ? "Det finnes allerede en person med denne e-posten."
          : "Kunne ikke opprette personen. Prøv igjen.",
        "danger",
      );
      return;
    }
    showToast(`${firstName} ${lastName} er opprettet.`);
    setPerson(EMPTY);
    setChecked(false);
  };

  const field = (name: keyof typeof EMPTY, label: string, type = "text") => (
    <label>
      {label}
      <input
        name={name}
        type={type}
        value={person[name]}
        onChange={(event) => setPerson({ ...person, [name]: event.target.value })}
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
        <input type="submit" value="Opprett" disabled={creating} className="btn-primary" />
      </form>
    </div>
  );
};
export default UserCreate;
