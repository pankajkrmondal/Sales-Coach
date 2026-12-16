import './fonts.js';
import './tq.css';
import { useEffect } from 'react';

/**
 * Wrapper component that adds the 'tq' class to <body> while rendered, ensuring
 * the TrainIQ design system styling is applied. When this component unmounts,
 * the class is removed to prevent styling from leaking into old admin screens.
 */
export default function TqScope({ children }) {
  useEffect(() => {
    document.body.classList.add('tq');
    return () => document.body.classList.remove('tq');
  }, []);

  return children;
}
