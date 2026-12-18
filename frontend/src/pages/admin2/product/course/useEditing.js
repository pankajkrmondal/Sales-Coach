import { useCallback, useEffect, useRef, useState } from 'react';
import { App } from 'antd';

/**
 * F-19: which editor is open, and whether it has unsaved changes. Shared by the Course view and Review (step 3d).
 * Opening another editor, or closing one, asks first when something is not saved.
 * Leaving the page with unsaved changes asks the browser's own question.
 */
export default function useEditing() {
  const { modal } = App.useApp();
  const [editing, setEditing] = useState(null); // { type, id, ... }
  const dirtyRef = useRef(false);
  const setDirty = useCallback((d) => {
    dirtyRef.current = d;
  }, []);

  useEffect(() => {
    const warn = (e) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const guard = (then) => {
    if (!dirtyRef.current) return then();
    modal.confirm({
      title: 'Leave without saving?',
      content: 'Your changes are not saved yet.',
      okText: 'Leave without saving',
      cancelText: 'Keep editing',
      onOk: () => {
        dirtyRef.current = false;
        then();
      },
    });
  };
  const open = (next) => guard(() => setEditing(next));
  const close = () => guard(() => setEditing(null));
  const stopEditing = () => setEditing(null); // only inside guard()
  /** After a save: nothing is unsaved any more; the editor closes unless keepOpen. */
  const saved = (keepOpen) => {
    dirtyRef.current = false;
    if (!keepOpen) setEditing(null);
  };

  return { editing, setEditing, setDirty, guard, open, close, stopEditing, saved };
}
