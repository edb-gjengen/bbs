import React from "react";

import { ProductCard } from "./ProductCard";
import styles from "./Register.module.css";
import { useRegister } from "./useRegister";
import { AllProductsQuery, OrderLineInput } from "../../types";
import { UserCard } from "../users/UserCard";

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
    toggleSelectedUser,
    selectedUser,
    addToOrder,
    order,
    total,
    onSubmit,
    reset,
  } = useRegister();

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <section>
        <h2>Hvem kjøper?</h2>
        {cardReaderEnabled && <p className={styles.hint}>Skann kortet ditt, eller trykk på navnet ditt.</p>}
        <div className={styles.userList}>
          <UserCard
            key={USER_EXTERNAL}
            user={null}
            onUser={() => toggleSelectedUser(USER_EXTERNAL)}
            active={selectedUser == USER_EXTERNAL}
          />
          {users.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              onUser={() => toggleSelectedUser(user.id)}
              active={selectedUser == user.id}
            />
          ))}
        </div>
        <button type="button" onClick={() => setShowAll(!showAll)} className={styles.showAll}>
          {showAll ? "Skjul gamliser" : "Vis alle"}
        </button>
      </section>
      <section className={styles.productListSection}>
        <h2>Kjøper hva?</h2>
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
        <span className={styles.total}>
          Totalt: <span>{total}</span>
        </span>
        <button type="button" onClick={onSubmit} className="primary">
          Kjøp
        </button>{" "}
        <button type="button" onClick={reset}>
          Start på nytt
        </button>
      </section>
    </div>
  );
};
export default Register;
