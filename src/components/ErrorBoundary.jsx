import React from 'react';

/* Last-resort UI: a render error should never leave a blank page. */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Kernel Craft crashed:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fatal">
          <h1>Kernel Craft hit an unexpected error</h1>
          <p>{String(this.state.error?.message || this.state.error)}</p>
          <button className="btn btn--primary" type="button" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}