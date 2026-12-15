import { useEffect, useRef } from 'react';
import { socket } from './socket';

/** Subscribe to a server event for the lifetime of the component, e.g. `useSocketEvent('interview.overdue', refetch)`. */
export function useSocketEvent<T = unknown>(event: string, handler: (payload: T) => void): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const listener = (payload: T) => handlerRef.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [event]);
}
