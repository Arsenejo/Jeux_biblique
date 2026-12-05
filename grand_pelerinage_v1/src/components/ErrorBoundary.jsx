import React from "react";

/**
 * Pare-chocs React (ErrorBoundary) empêchant tout écran blanc fatal,
 * notamment lors d'une mise à jour en cours (ChunkLoadError) ou d'un incident inattendu.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error) {
    const msg = String(error?.message || error || "").toLowerCase();
    const isChunkError =
      msg.includes("dynamically imported module") ||
      msg.includes("chunk") ||
      msg.includes("loading css") ||
      msg.includes("failed to fetch");
    return { hasError: true, isChunkError };
  }

  componentDidCatch(error) {
    if (typeof console !== "undefined") {
      console.warn("[ErrorBoundary] Incident intercepté proprement :", error?.message || error);
    }
  }

  handleRetry = () => {
    if (this.state.isChunkError && typeof window !== "undefined") {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, isChunkError: false });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="error-boundary-card" role="alert" aria-live="assertive">
        <div className="error-boundary-inner">
          <span className="pill">🕊️ REPRISE EN PAIX</span>
          <h2>
            {this.state.isChunkError
              ? "Une nouvelle version vient d'être mise en ligne"
              : (this.props.title || "Un petit imprévu est survenu sur cet écran")}
          </h2>
          <p className="muted">
            {this.state.isChunkError
              ? "Actualise la page pour charger la dernière version sans perdre ta progression."
              : "Tes progrès et ton carnet restent en sécurité. Tu peux réessayer immédiatement."}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
            <button type="button" className="primary-button" onClick={this.handleRetry}>
              {this.state.isChunkError ? "Actualiser maintenant" : (this.props.resetLabel || "Réessayer")}
            </button>
            {!this.state.isChunkError && typeof window !== "undefined" && (
              <button type="button" className="secondary-button" onClick={() => window.location.reload()}>
                Recharger l'application
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}

