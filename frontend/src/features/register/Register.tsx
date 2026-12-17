import clsx from "clsx";
import React from "react";

import { SearchField } from "../../components/SearchField";
import { StockWarning } from "../../components/StockWarning";
import { AllProductsQuery, OrderLineInput } from "../../types";
import { PeopleList } from "../users/PeopleList";
import { UserCard } from "../users/UserCard";
import { ProductCard } from "./ProductCard";
import styles from "./Register.module.css";
import { useRegister } from "./useRegister";

const USER_EXTERNAL = "external";

const Register = (): React.JSX.Element => {
  const {
    users,
    products,
    loading,
    cardReaderEnabled,
    showAll,
    setShowAll,
    showAllProducts,
    setShowAllProducts,
    userSearch,
    setUserSearch,
    productSearch,
    setProductSearch,
    showExternal,
    noUsersFound,
    noProductsFound,
    toggleSelectedUser,
    selectedUser,
    addToOrder,
    order,
    total,
    short,
    onSubmit,
    buying,
    reset,
  } = useRegister();

  if (loading) {
    return <div>Laster …</div>;
  }

  return (
    <div>
      <section className={clsx({ [styles.chosen]: selectedUser })}>
        <h2>Hvem kjøper?</h2>
        {cardReaderEnabled && <p className={styles.hint}>Skann kortet ditt, eller trykk på navnet ditt.</p>}
        <div className={styles.userSearch}>
          <SearchField label="Søk etter person" placeholder="Søk på navn" value={userSearch} onChange={setUserSearch} />
        </div>
        {noUsersFound && <p>Fant ingen med det navnet.</p>}
        <PeopleList
          chosen={selectedUser}
          onChange={() => {
            toggleSelectedUser(selectedUser);
            setUserSearch("");
          }}
        >
          {showExternal && (
            <UserCard
              key={USER_EXTERNAL}
              user={null}
              onUser={() => toggleSelectedUser(USER_EXTERNAL)}
              active={selectedUser == USER_EXTERNAL}
            />
          )}
          {users.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              onUser={() => toggleSelectedUser(user.id)}
              active={selectedUser == user.id}
            />
          ))}
        </PeopleList>
        {/* A search is for everyone already */}
        {!userSearch.trim() && (
          <button type="button" onClick={() => setShowAll(!showAll)} className={styles.showAll}>
            {showAll ? "Skjul gamliser" : "Vis alle"}
          </button>
        )}
      </section>
      <section className={styles.productListSection}>
        <h2>Kjøper hva?</h2>
        <SearchField
          label="Søk etter vare"
          placeholder="Søk på vare"
          value={productSearch}
          onChange={setProductSearch}
        />
        {noProductsFound && productSearch.trim() && (
          <p>Fant ingen slik vare.{!showAllProducts && " Trykk «Vis alle varer» for å søke blant de inaktive også."}</p>
        )}
        <div className={styles.productList}>
          {products.map((product: AllProductsQuery["allProducts"][number]) => (
            <ProductCard
              key={product.id}
              product={product}
              onProduct={() => addToOrder(product.id)}
              amount={order.find((orderLine: OrderLineInput) => orderLine.productId === product.id)?.amount || 0}
              active={order.some((orderLine: OrderLineInput) => orderLine.productId === product.id)}
            />
          ))}
        </div>
        <button type="button" onClick={() => setShowAllProducts(!showAllProducts)} className={styles.showAll}>
          {showAllProducts ? "Skjul inaktive varer" : "Vis alle varer"}
        </button>
      </section>
      <section className={styles.checkout}>
        <StockWarning short={short} />
        <div className={styles.checkoutRow}>
          <span className={styles.total}>
            Totalt: <span>{total}</span>
          </span>
          <button type="button" onClick={onSubmit} className={`primary ${styles.buy}`} disabled={buying}>
            Kjøp
          </button>{" "}
          <button type="button" onClick={reset}>
            Start på nytt
          </button>
        </div>
      </section>
    </div>
  );
};
export default Register;
