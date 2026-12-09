import { ApolloProvider } from "@apollo/client/react";
import React from "react";
import { BrowserRouter as Router } from "react-router-dom";

import styles from "./App.module.css";
import { Routes } from "./Routes";
import client from "./client";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Toast } from "./components/Toast";
import { ToastProvider } from "./components/ToastProvider";
import { Wireframe } from "./components/Wireframe";
import { ScannerProvider } from "./scanner/ScannerProvider";

const App = (): React.JSX.Element => (
  <ApolloProvider client={client}>
    <Router>
      <ToastProvider>
        <ScannerProvider>
          <Header />
          <div className={styles.app}>
            <Routes />
            <Wireframe />
          </div>
          <Footer />
          <Toast />
        </ScannerProvider>
      </ToastProvider>
    </Router>
  </ApolloProvider>
);

export default App;
