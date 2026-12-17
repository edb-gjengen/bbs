import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";

import { ALREADY_REGISTERED_MS } from "../../contexts/ToastContext";
import { useAllProducts, useAllUsers } from "../../hooks/useFresh";
import { useRequestId } from "../../hooks/useRequestId";
import { useToast } from "../../hooks/useToast";
import { useUpNext } from "../../hooks/useUpNext";
import { useScan, useScanner } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { CreateOrderDocument, OrderLineInput } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { addLine, beyondStock, orderTotal } from "../../utils/order";
import { matchesSearch } from "../../utils/search";
import { activeUserFilter } from "../../utils/users";
import { useCardLookup } from "../cards/useCardLookup";

const USER_EXTERNAL = "external";

export const useRegister = () => {
  const [showAll, setShowAll] = useState(false);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [order, setOrder] = useState<OrderLineInput[]>([]);
  const { showToast } = useToast();
  const requestId = useRequestId();
  const lookupCard = useCardLookup();
  const { config: scannerConfig } = useScanner();

  const { products: allProducts = [], loading, refetch: refetchProducts } = useAllProducts();
  const foundProducts = allProducts.filter(
    (product) => (showAllProducts || product.active) && matchesSearch(product.name, productSearch),
  );
  // A product in the order always shows, so its count is visible: also when it is inactive
  // (sold out on paper) or isn't what is searched for
  const products = allProducts.filter(
    (product) => foundProducts.includes(product) || order.some((orderLine) => orderLine.productId === product.id),
  );

  const { users: allUsers = [], loading: usersLoading, refetch: refetchUsers } = useAllUsers();
  // A search is for everyone, also those hidden as inactive
  const foundUsers = allUsers.filter((user) =>
    userSearch.trim()
      ? matchesSearch(`${user.firstName} ${user.lastName}`, userSearch)
      : showAll || activeUserFilter(user),
  );
  // Whoever is buying always shows
  const users = allUsers.filter((user) => foundUsers.includes(user) || user.id === selectedUser);
  const externalFound = matchesSearch("Ekstern", userSearch);

  const [createOrderMutation, { loading: buying }] = useMutation(CreateOrderDocument);
  const upNext = useUpNext();
  // For a card lookup, which can take until after it has changed
  const buyingNow = useRef(buying);
  useEffect(() => {
    buyingNow.current = buying;
  }, [buying]);

  const clearSearches = () => {
    setUserSearch("");
    setProductSearch("");
  };

  const reset = () => {
    setOrder([]);
    setSelectedUser("");
    clearSearches();
    requestId.renew();
  };

  /** Starts over after a purchase, with what was scanned while it was being sent. */
  const startNext = () => {
    reset();
    const { productIds, userId } = upNext.take();
    setOrder(productIds.reduce(addLine, []));
    if (userId) setSelectedUser(userId);
  };

  const toggleSelectedUser = (userId: string) => {
    if (buying) upNext.setUser(userId);
    else setSelectedUser((currentUserId) => (currentUserId === userId ? "" : userId));
  };

  const addToOrder = (productId: string) => {
    if (buying) {
      upNext.addProduct(productId);
      return;
    }
    // Updates from the current state, since several scans can arrive before the next render
    setOrder((currentOrder) => addLine(currentOrder, productId));
  };

  /** A barcode picks a product, a card picks who is buying. */
  useScan(async ({ code, role }) => {
    // The reader may have typed the code into a search field
    clearSearches();

    if (role !== "nfc") {
      const barcode = normalizeScan(code);
      const product = allProducts.find((product) => product.barcode && product.barcode === barcode);
      if (product) {
        addToOrder(product.id);
        return;
      }
      if (role === "barcode") {
        showToast(`Fant ingen vare med strekkoden ${code}. Koble den til en vare under Strekkoder.`, "danger");
        return;
      }
    }

    let user;
    try {
      user = await lookupCard(code);
    } catch (error) {
      console.error("Card lookup failed", error);
      showToast("Kunne ikke slå opp kortet.", "danger");
      return;
    }
    if (!user) {
      showToast(
        role === "nfc" ? "Ukjent kort. Be en admin registrere det under Kort." : `Ukjent kort eller strekkode: ${code}`,
        "danger",
      );
      return;
    }
    if (buyingNow.current) {
      upNext.setUser(user.id);
      return;
    }
    setSelectedUser(user.id);
    showToast(`Hei, ${user.firstName}!`);
  });

  // Only admins have internal prices
  const internalPrices = !!allUsers.find((user) => user.id === selectedUser)?.internalPrices;
  const sum = orderTotal(allProducts, order, !internalPrices);
  const total = formatCurrency(sum);

  const onSubmit = async () => {
    if (requestId.justRenewed()) return;
    let res;
    try {
      res = await createOrderMutation({
        variables: {
          customerId: selectedUser,
          isExternal: selectedUser === USER_EXTERNAL,
          orderLines: order,
          requestId: requestId.current(),
          expectedSum: sum.toFixed(2),
        },
      });
    } catch (error) {
      console.error("Purchase failed", error);
      showToast(`Kunne ikke registrere kjøpet. Prøv igjen.${upNext.drop()}`, "danger");
      return;
    }
    const { data } = res;
    const createOrderResponse = data?.createOrder;
    if (createOrderResponse?.__typename === "CreateOrderSuccess") {
      const { order } = createOrderResponse;
      const orderLines = (order?.orderlines || [])
        .map((orderLine) => `${orderLine.amount} ${orderLine.product.name}`)
        .join(", ");
      const who = !order.customer ? "Ekstern" : `${order.customer?.firstName} ${order.customer?.lastName}`;
      showToast(`${who} kjøpte: ${orderLines}`);
      startNext();
      return;
    }

    if (createOrderResponse?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(createOrderResponse.message, "danger", ALREADY_REGISTERED_MS);
      startNext();
      return;
    }

    if (createOrderResponse?.__typename === "FormErrors") {
      showToast(`${createOrderResponse.message}${upNext.drop()}`, "danger");
      // It may be that a price is no longer what it says here, or that the buyer has other prices
      void Promise.all([refetchProducts(), refetchUsers()]).catch(() => {});
      return;
    }

    if (createOrderResponse?.__typename === "InsufficientFunds") {
      showToast(
        `${createOrderResponse.message} Du mangler ${formatCurrency(createOrderResponse.amountLacking)} kr.${upNext.drop()}`,
        "danger",
      );
    }
  };
  return {
    loading: loading || usersLoading,
    cardReaderEnabled: scannerConfig.devices.nfc.driver !== "off",
    users,
    products,
    showAll,
    setShowAll,
    showAllProducts,
    setShowAllProducts,
    userSearch,
    setUserSearch,
    productSearch,
    setProductSearch,
    showExternal: externalFound || selectedUser === USER_EXTERNAL,
    noUsersFound: !externalFound && foundUsers.length === 0,
    noProductsFound: foundProducts.length === 0,
    toggleSelectedUser,
    selectedUser,
    addToOrder,
    order,
    total,
    short: beyondStock(allProducts, order),
    onSubmit,
    buying,
    reset: () => {
      if (!buying) reset();
    },
  };
};
