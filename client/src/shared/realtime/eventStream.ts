type EventHandler = (data: string) => void;
type ConnectionOpenHandler = () => void;
type Unsubscribe = () => void;

export interface EventStream {
  subscribe: (eventName: string, handler: EventHandler) => Unsubscribe;
  onOpen: (handler: ConnectionOpenHandler) => Unsubscribe;
}

const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30000;

const executeSafely = <T extends unknown[]>(
  handler: (...args: T) => void,
  ...args: T
): void => {
  try {
    handler(...args);
  } catch (error) {
    console.error("Event stream subscriber failed", error);
  }
};

export const createEventStream = (url: string): EventStream => {
  const eventSubscribers = new Map<string, Set<EventHandler>>();
  const connectionOpenSubscribers = new Set<ConnectionOpenHandler>();

  let eventSource: EventSource | null = null;

  let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectAttempts = 0;

  const hasSubscribers = (): boolean =>
    connectionOpenSubscribers.size > 0 ||
    [...eventSubscribers.values()].some((subscribers) => subscribers.size > 0);

  const registerEventListener = (
    source: EventSource,
    eventName: string,
  ): void => {
    source.addEventListener(eventName, (event) => {
      const data = (event as MessageEvent<string>).data;

      eventSubscribers.get(eventName)?.forEach((handler) => {
        executeSafely(handler, data);
      });
    });
  };

  const cancelScheduledReconnect = (): void => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  // Retries forever with a capped delay: a temporary outage must not leave
  // the tab disconnected until a page refresh.
  const scheduleReconnect = (): void => {
    if (!hasSubscribers() || reconnectTimer !== null) {
      return;
    }

    const delay = Math.min(
      INITIAL_RECONNECT_DELAY_MS * 2 ** reconnectAttempts,
      MAX_RECONNECT_DELAY_MS,
    );

    reconnectAttempts += 1;

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      ensureConnection();
    }, delay);
  };

  const ensureConnection = (): void => {
    if (
      eventSource !== null ||
      reconnectTimer !== null ||
      !hasSubscribers()
    ) {
      return;
    }

    let newSource: EventSource;

    try {
      newSource = new EventSource(url);
    } catch (error) {
      console.error("Failed to create event stream", error);
      scheduleReconnect();
      return;
    }

    eventSource = newSource;

    newSource.addEventListener("open", () => {
      reconnectAttempts = 0;

      connectionOpenSubscribers.forEach((handler) => {
        executeSafely(handler);
      });
    });

    newSource.addEventListener("error", () => {
      // EventSource handles temporary connection failures and reconnects
      // automatically. Only a closed source has to be reopened here.
      if (newSource.readyState === EventSource.CLOSED) {
        eventSource = null;
        scheduleReconnect();
      }
    });

    eventSubscribers.forEach((_, eventName) => {
      registerEventListener(newSource, eventName);
    });
  };

  // Skips any pending backoff wait: used when a new subscriber, the network or
  // tab visibility suggests a connection could work now.
  const retryConnection = (): void => {
    if (eventSource !== null) {
      return;
    }

    cancelScheduledReconnect();
    ensureConnection();
  };

  const closeConnection = (): void => {
    cancelScheduledReconnect();

    eventSource?.close();
    eventSource = null;
    reconnectAttempts = 0;

    eventSubscribers.clear();
  };

  const cancelScheduledDisconnect = (): void => {
    if (disconnectTimer !== null) {
      clearTimeout(disconnectTimer);
      disconnectTimer = null;
    }
  };

  const scheduleDisconnect = (): void => {
    if (hasSubscribers() || disconnectTimer !== null) {
      return;
    }

    // Allow immediate resubscriptions without closing the connection,
    // including React Strict Mode's effect cleanup/setup cycle.
    disconnectTimer = setTimeout(() => {
      disconnectTimer = null;

      if (!hasSubscribers()) {
        closeConnection();
      }
    }, 0);
  };

  window.addEventListener("online", retryConnection);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      retryConnection();
    }
  });

  return {
    subscribe: (eventName, handler) => {
      cancelScheduledDisconnect();

      const hasExistingSource = eventSource !== null;
      let subscribers = eventSubscribers.get(eventName);
      const isNewEventType = subscribers === undefined;

      if (subscribers === undefined) {
        subscribers = new Set<EventHandler>();
        eventSubscribers.set(eventName, subscribers);
      }
      subscribers.add(handler);
      retryConnection();
      if (hasExistingSource && isNewEventType && eventSource !== null) {
        registerEventListener(eventSource, eventName);
      }

      return () => {
        subscribers.delete(handler);
        scheduleDisconnect();
      };
    },

    onOpen: (handler) => {
      cancelScheduledDisconnect();

      connectionOpenSubscribers.add(handler);

      retryConnection();

      return () => {
        connectionOpenSubscribers.delete(handler);
        scheduleDisconnect();
      };
    },
  };
};
