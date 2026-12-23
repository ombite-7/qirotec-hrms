import { io, Socket } from 'socket.io-client';
import { getSocketBaseUrl } from '../../config/env';

type SocketErrorListener = (error: Error) => void;
type SocketConnectionListener = (connected: boolean) => void;
type SocketEventListener<T = unknown> = (payload: T) => void;

class SocketService {
  private socket: Socket | null = null;
  private authToken: string | null = null;
  private readonly errorListeners = new Set<SocketErrorListener>();
  private readonly connectionListeners = new Set<SocketConnectionListener>();
  private readonly customEventListeners = new Map<
    string,
    Set<SocketEventListener>
  >();

  private emitError(error: Error): void {
    this.errorListeners.forEach(listener => {
      try {
        listener(error);
      } catch {
        // Ignore listener errors
      }
    });
  }

  private emitConnectionChange(connected: boolean): void {
    this.connectionListeners.forEach(listener => {
      try {
        listener(connected);
      } catch {
        // Ignore listener errors
      }
    });
  }

  private attachCustomListeners(socket: Socket): void {
    this.customEventListeners.forEach((listeners, event) => {
      listeners.forEach(listener => {
        socket.on(event, listener);
      });
    });
  }

  /**
   * Opens or reuses the authenticated Socket.IO singleton connection.
   * Re-registers rooms automatically on initial connect and every reconnect.
   */
  connect(token: string): Socket {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) {
      throw new Error('Authentication token is required to connect Socket.IO.');
    }

    if (this.socket) {
      if (this.authToken === cleanToken) {
        if (!this.socket.connected) {
          this.socket.connect();
        }
        return this.socket;
      }

      this.disconnect();
    }

    this.authToken = cleanToken;
    const socket = io(getSocketBaseUrl(), {
      auth: { token: cleanToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on('connect', () => {
      this.emitConnectionChange(true);
      if (this.authToken) {
        socket.emit('register', { token: this.authToken });
      }
    });

    socket.on('disconnect', () => {
      this.emitConnectionChange(false);
    });

    socket.on('connect_error', (err: Error) => {
      this.emitConnectionChange(false);
      this.emitError(
        err instanceof Error
          ? err
          : new Error('Socket.IO connection error'),
      );
    });

    socket.on('registration-error', (payload?: { message?: string }) => {
      const message = payload?.message || 'Socket authentication required';
      this.emitError(new Error(message));
    });

    this.attachCustomListeners(socket);
    this.socket = socket;
    return socket;
  }

  /**
   * Emits a `register` event for the active socket with the provided or stored JWT.
   */
  register(token?: string): void {
    const tokenToUse = token ?? this.authToken;
    if (!tokenToUse) {
      return;
    }
    this.authToken = tokenToUse;
    if (this.socket) {
      this.socket.auth = { token: tokenToUse };
      if (this.socket.connected) {
        this.socket.emit('register', { token: tokenToUse });
      }
    }
  }

  /**
   * Disconnects and tears down the Socket.IO singleton cleanly.
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.authToken = null;
    this.emitConnectionChange(false);
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  isConnected(): boolean {
    return Boolean(this.socket?.connected);
  }

  /**
   * Subscribes to a server Socket.IO event (for example `new-notification` or
   * `hiring-candidate-updated`) and returns an unsubscribe handler.
   */
  on<T = unknown>(event: string, listener: SocketEventListener<T>): () => void {
    let listeners = this.customEventListeners.get(event);
    if (!listeners) {
      listeners = new Set();
      this.customEventListeners.set(event, listeners);
    }
    listeners.add(listener as SocketEventListener);
    if (this.socket) {
      this.socket.on(event, listener as SocketEventListener);
    }

    return () => {
      listeners?.delete(listener as SocketEventListener);
      this.socket?.off(event, listener as SocketEventListener);
    };
  }

  onError(listener: SocketErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  onConnectionChange(listener: SocketConnectionListener): () => void {
    this.connectionListeners.add(listener);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }
}

export const socketService = new SocketService();
