import React from "react";

import styles from "./ErrorBoundary.module.css";

type Props = {
  /** The address. Going to another page is a new chance. */
  path: string;
  children: React.ReactNode;
};

/** Shows a message instead of a blank screen when a page can't be loaded or shown. React needs a class for this. */
export class ErrorBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.path !== this.props.path) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.message} role="alert">
        <p>Får ikke vist siden. Sjekk at du er på nett, og last siden på nytt.</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          Last siden på nytt
        </button>
      </div>
    );
  }
}
