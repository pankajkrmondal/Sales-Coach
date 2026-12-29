import { Component } from 'react';
import { useLocation } from 'react-router-dom';
import FullPageMessage from './FullPageMessage.jsx';

class Boundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prevProps, prevState) {
    // The Back button or a link leads to another page: show that one
    if (prevState.failed && this.state.failed && prevProps.locationKey !== this.props.locationKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <FullPageMessage
        title="This page could not be shown"
        text="Something went wrong, or a new version of the app is out. Reload the page to go on."
        action="Reload"
        onAction={() => window.location.reload()}
      />
    );
  }
}

/** Around all pages: a display error, or a part of the app that is gone after a release, never leaves a blank page (G-06). */
export default function ErrorBoundary({ children }) {
  return <Boundary locationKey={useLocation().key}>{children}</Boundary>;
}
