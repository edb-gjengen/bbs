import React from "react";

import styles from "./SearchField.module.css";

type SearchFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

export const SearchField = ({ label, placeholder, value, onChange }: SearchFieldProps): React.JSX.Element => (
  <div className={styles.search}>
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
    />
    {value !== "" && (
      <button type="button" onClick={() => onChange("")}>
        Tøm
      </button>
    )}
  </div>
);
