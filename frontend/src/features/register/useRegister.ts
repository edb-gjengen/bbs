import { useMutation, useQuery } from "@apollo/client/react";
import { useState } from "react";

import { useToast } from "../../hooks/useToast";
import { useScan, useScanner } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { AllProductsDocument, AllUsersDocument, CreateOrderDocument, OrderLineInput } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { addLine, orderTotal } from "../../utils/order";
import { activeUserFilter } from "../../utils/users";
import { useCardLookup } from "../cards/useCardLookup";

const USER_EXTERNAL = "external";

export const useRegister = () => {
  const [showAll, setShowAll] = useState(false);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [selectedUser, setSelectedUser] = useState("");
  const [order, setOrder] = useState<OrderLineInput[]>([]);
  const { showToast } = useToast();
  const lookupCard = useCardLookup();
  const { config: scannerConfig } = useScanner();

  const { data, loading } = useQuery(AllProductsDocument);
  const allProducts = data?.allProducts || [];
  // A product in the order shows even when it is inactive (sold out on paper), so its count is visible
  const products = allProducts.filter(
    (product) => showAllProducts || product.active || order.some((orderLine) => orderLine.productId === product.id),
  );

  const { data: usersData, loading: usersLoading } = useQuery(AllUsersDocument);
  const allUsers = usersData?.allUsers || [];
  // Someone who scanned their card shows even if they are hidden as inactive
  const users = allUsers.filter((user) => showAll || activeUserFilter(user) || user.id === selectedUser);

  const [createOrderMutation] = useMutation(CreateOrderDocument, {
    variables: { customerId: selectedUser, isExternal: selectedUser === USER_EXTERNAL, orderLines: order },
  });

  const reset = () => {
    setOrder([]);
    setSelectedUser("");
  };

  const toggleSelectedUser = (userId: string) => {
    setSelectedUser((currentUserId) => (currentUserId === userId ? "" : userId));
  };

  const addToOrder = (productId: string) => {
    // Updates from the current state, since several scans can arrive before the next render
    setOrder((currentOrder) => addLine(currentOrder, productId));
  };

  /** A barcode picks a product, a card picks who is buying. */
  useScan(async ({ code, role }) => {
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
    setSelectedUser(user.id);
    showToast(`Hei, ${user.firstName}!`);
  });

  const total = formatCurrency(orderTotal(allProducts, order, selectedUser === USER_EXTERNAL));

  const onSubmit = async () => {
    let res;
    try {
      res = await createOrderMutation();
    } catch {
      showToast("Whoops");
      console.log("woops");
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
      reset();
      return;
    }

    if (createOrderResponse?.__typename === "FormErrors") {
      showToast(createOrderResponse.message, "danger");
      return;
    }

    if (createOrderResponse?.__typename === "InsufficientFunds") {
      showToast(`${createOrderResponse.message} Du mangler ${createOrderResponse.amountLacking},-`, "danger");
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
    toggleSelectedUser,
    selectedUser,
    addToOrder,
    order,
    total,
    onSubmit,
    reset,
  };
};
