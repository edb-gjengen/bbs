import React from "react";
import { Route, Routes as ReactRouterRoutes } from "react-router-dom";

const Barcodes = React.lazy(() => import("./features/barcodes/Barcodes"));
const Cards = React.lazy(() => import("./features/cards/Cards"));
const ScannerSettings = React.lazy(() => import("./features/scanners/ScannerSettings"));
const Splash = React.lazy(() => import("./components/Splash"));
const UserCreate = React.lazy(() => import("./features/auth/UserCreate"));
const Deposit = React.lazy(() => import("./features/deposit/Deposit"));
const Inventory = React.lazy(() => import("./features/inventory/Inventory"));
const InventoryAdd = React.lazy(() => import("./features/inventory/InventoryAdd"));
const InventoryReport = React.lazy(() => import("./features/inventory/InventoryReport"));
const Log = React.lazy(() => import("./features/log/Log"));
const Register = React.lazy(() => import("./features/register/Register"));
const OrderStats = React.lazy(() => import("./features/stats/OrderStats"));
const ProductStats = React.lazy(() => import("./features/stats/ProductStats"));
const Stats = React.lazy(() => import("./features/stats/Stats"));
const UserStats = React.lazy(() => import("./features/stats/UserStats"));
const UserDetail = React.lazy(() => import("./features/users/UserDetail"));
const UserList = React.lazy(() => import("./features/users/UserList"));

export const Routes = (): React.JSX.Element => (
  <React.Suspense fallback={<div>Loading...</div>}>
    <ReactRouterRoutes>
      <Route path="/barcodes" element={<Barcodes />} />
      <Route path="/cards" element={<Cards />} />
      <Route path="/scanners" element={<ScannerSettings />} />
      <Route path="/deposit" element={<Deposit />} />
      <Route path="/inventory" element={<Inventory />} />
      <Route path="/inventory/add" element={<InventoryAdd />} />
      <Route path="/report" element={<InventoryReport />} />
      <Route path="/log" element={<Log />} />
      <Route path="/stats" element={<Stats />} />
      <Route path="/stats/orders" element={<OrderStats />} />
      <Route path="/stats/products" element={<ProductStats />} />
      <Route path="/stats/users" element={<UserStats />} />
      <Route path="/users" element={<UserList />} />
      <Route path="/users/create" element={<UserCreate />} />
      <Route path="/user/:userId" element={<UserDetail />} />
      <Route path="/" element={<Register />} />
      <Route path="*" element={<Splash brandText="404" noOverlay />} />
    </ReactRouterRoutes>
  </React.Suspense>
);
