import { defineStore } from 'pinia';

interface Snackbar {
  visible: boolean;
  message: string;
  color: string;
}

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

/** Eventos reservados para notificaciones: los mismos que envía la PWA por push. */
export const TOAST_EVENT_TYPES = [
  'booking_created',
  'booking_pending_approval',
  'waitlist_offer',
] as const;

export type ToastEventType = (typeof TOAST_EVENT_TYPES)[number];

export interface ToastNotification extends Snackbar {
  id: string;
  title?: string;
  icon?: string;
}

interface UiStoreState {
  sidebar: boolean;
  theme: 'light' | 'dark';
  globalLoading: boolean;
  snackbar: Snackbar;
  toasts: ToastNotification[];
  notificationsOpen: boolean;
  /** Apertura del escáner QR solicitada desde fuera de Agenda (dock móvil). */
  qrScannerOpen: boolean;
}

const THEME_STORAGE_KEY = 'nexo-theme';
let toastSequence = 0;

function createToastId(): string {
  toastSequence += 1;
  return `toast-${Date.now()}-${toastSequence}`;
}

function detectInitialTheme(): 'light' | 'dark' {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // localStorage puede estar bloqueado (modo privado) — caemos a la preferencia del sistema
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function persistTheme(theme: 'light' | 'dark') {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // silencioso: no persistir el tema no es un error de usuario
  }
}

export const useUiStore = defineStore('ui', {
  state: (): UiStoreState => ({
    sidebar: false,
    theme: 'light',
    globalLoading: false,
    snackbar: { visible: false, message: '', color: 'info' },
    toasts: [],
    notificationsOpen: false,
    qrScannerOpen: false,
  }),

  actions: {
    setQrScannerOpen(open: boolean) {
      this.qrScannerOpen = open;
    },
    initTheme() {
      this.theme = detectInitialTheme();
      persistTheme(this.theme);
    },
    toggleTheme() {
      this.theme = this.theme === 'light' ? 'dark' : 'light';
      persistTheme(this.theme);
    },
    /**
     * Feedback ordinario de acciones (guardar, copiar, errores de formulario):
     * snackbar simple de un solo mensaje. Las cards apiladas están reservadas
     * para eventos — ver `showEventNotification`.
     */
    showNotification(message: string, color = 'info') {
      this.snackbar = { visible: false, message, color };
      // Re-emisión en el próximo tick: permite que dos mensajes idénticos
      // consecutivos reinicien timer y animación en lugar de ser ignorados.
      requestAnimationFrame(() => {
        this.snackbar = { visible: true, message, color };
      });
    },
    /**
     * Notificación de evento reservada: solo los tipos que la PWA envía por
     * push (cita nueva, cita pendiente de aprobación, oferta de lista de
     * espera). Cada evento agrega una card nueva al stack; no reemplaza.
     */
    showEventNotification(
      eventType: string,
      payload: { title?: string; message: string; color?: ToastVariant; icon?: string },
    ) {
      if (!(TOAST_EVENT_TYPES as readonly string[]).includes(eventType)) return;

      this.toasts.unshift({
        id: createToastId(),
        visible: true,
        message: payload.message,
        color: payload.color ?? 'info',
        title: payload.title,
        icon: payload.icon,
      });
    },
    dismissNotification(id: string) {
      this.toasts = this.toasts.filter((toast) => toast.id !== id);
    },
    clearNotifications() {
      this.toasts = [];
    },
  },
});
