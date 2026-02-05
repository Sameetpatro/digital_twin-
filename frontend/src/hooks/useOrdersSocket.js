import { useEffect } from "react";

export default function useOrdersSocket(onEvent) {
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:3000");

    ws.onopen = () => {
      console.log("WS connected");
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onEvent(data);
    };

    ws.onerror = (e) => {
     console.warn("WS transient error (likely HMR)", e);
    };

    return () => {
      ws.close();
    };
  }, [onEvent]);
}
