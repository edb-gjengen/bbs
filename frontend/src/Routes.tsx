import React from "react";
import { Outlet, Route, Routes as ReactRouterRoutes } from "react-router-dom";

import { MainLayout } from "./components/MainLayout";
import { ScannerProvider } from "./scanner/ScannerProvider";

const Barcodes = React.lazy(() => import("./features/barcodes/Barcodes"));
const CustomerDisplay = React.lazy(() => import("./features/kiosk/CustomerDisplay"));
const Kasse = React.lazy(() => import("./features/kiosk/Kasse"));
const KasseSimulator = React.lazy(() => import("./features/kiosk/KasseSimulator"));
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
const Menu = React.lazy(() => import("./features/menu/Menu"));
const OrderStats = React.lazy(() => import("./features/stats/OrderStats"));
const ProductStats = React.lazy(() => import("./features/stats/ProductStats"));
const Stats = React.lazy(() => import("./features/stats/Stats"));
const UserStats = React.lazy(() => import("./features/stats/UserStats"));
const UserDetail = React.lazy(() => import("./features/users/UserDetail"));
const UserList = React.lazy(() => import("./features/users/UserList"));

/** Pages that read the scanners. The customer display stays outside, so it never opens a reader the kasse uses. */
const WithScanners = () => (
  <ScannerProvider>
    <Outlet />
  </ScannerProvider>
);

export const Routes = (): React.JSX.Element => (
  <React.Suspense fallback={<div>Loading...</div>}>
    <ReactRouterRoutes>
      <Route path="/kundeskjerm" element={<CustomerDisplay />} />
      <Route path="/meny" element={<Menu />} />
      <Route path="/kasse/simulator" element={<KasseSimulator />} />
      <Route element={<WithScanners />}>
        <Route path="/kasse" element={<Kasse />} />
        <Route element={<MainLayout />}>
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
        </Route>
      </Route>
    </ReactRouterRoutes>
  </React.Suspense>
);
