import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createVuetify } from 'vuetify';
import { nextTick } from 'vue';
import AppToast from '../src/shared/components/AppToast.vue';
import { useUiStore, type ToastNotification } from '../src/shared/stores/ui.store';

function toast(id: string, message: string, color = 'info'): ToastNotification {
  return { id, visible: true, message, color };
}

function mountToast() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const vuetify = createVuetify();

  return mount(AppToast, {
    global: {
      plugins: [pinia, vuetify],
      stubs: { VIcon: true },
    },
  });
}

describe('AppToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders a compact notification card with status icon, message and close action', async () => {
    const wrapper = mountToast();
    const uiStore = useUiStore();

    uiStore.toasts = [{ ...toast('1', 'Cambios guardados', 'success'), title: 'Listo' }];
    await nextTick();

    expect(wrapper.find('.app-toast--success').exists()).toBe(true);
    expect(wrapper.find('.app-toast__message').text()).toBe('Cambios guardados');
    expect(wrapper.find('.app-toast__title').text()).toBe('Listo');
    expect(wrapper.get('[aria-label="Cerrar notificación"]').exists()).toBe(true);

    await wrapper.get('[aria-label="Cerrar notificación"]').trigger('click');
    expect(uiStore.toasts).toHaveLength(0);
  });

  it('stacks every notification in front while leaving previous cards partly visible', async () => {
    const wrapper = mountToast();
    const uiStore = useUiStore();

    uiStore.toasts = [
      toast('3', 'Tercera', 'success'),
      toast('2', 'Segunda', 'warning'),
      toast('1', 'Primera', 'info'),
    ];
    await nextTick();

    const cards = wrapper.findAll('.app-toast');
    expect(cards).toHaveLength(3);
    expect(cards.map((card) => card.find('.app-toast__message').text())).toEqual([
      'Tercera',
      'Segunda',
      'Primera',
    ]);

    const first = cards[0];
    const second = cards[1];
    expect(first.attributes('style')).toContain('--toast-offset: 0px');
    expect(second.attributes('style')).toContain('--toast-offset: 10px');
    expect(second.attributes('style')).toContain('--toast-scale: 0.982');
    expect(first.attributes('style')).toContain('z-index: 3');
    expect(second.attributes('style')).toContain('z-index: 2');
  });

  it('keeps independent timeouts and dismisses only the notification that expires', async () => {
    const wrapper = mountToast();
    const uiStore = useUiStore();

    uiStore.toasts = [toast('info', 'Información', 'info')];
    await nextTick();
    vi.advanceTimersByTime(3999);
    expect(uiStore.toasts).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(uiStore.toasts).toHaveLength(0);

    uiStore.toasts = [toast('error', 'Error', 'error'), toast('success', 'Success', 'success')];
    await nextTick();
    vi.advanceTimersByTime(4000);
    expect(uiStore.toasts.map((item) => item.id)).toEqual(['error']);
    vi.advanceTimersByTime(3999);
    expect(uiStore.toasts.map((item) => item.id)).toEqual(['error']);
    vi.advanceTimersByTime(1);
    expect(uiStore.toasts).toHaveLength(0);

    wrapper.unmount();
  });

  it('keeps ordinary feedback out of the reserved event cards', async () => {
    const wrapper = mountToast();
    const uiStore = useUiStore();

    uiStore.showNotification('Cambios guardados', 'success');

    expect(uiStore.toasts).toHaveLength(0);
    expect(uiStore.snackbar).toMatchObject({ message: 'Cambios guardados', color: 'success' });

    vi.advanceTimersByTime(100);
    await nextTick();
    expect(uiStore.snackbar.visible).toBe(true);
    expect(uiStore.toasts).toHaveLength(0);

    wrapper.unmount();
  });

  it('reserves event cards for PWA notification types only', async () => {
    const wrapper = mountToast();
    const uiStore = useUiStore();

    uiStore.showEventNotification('booking_created', {
      title: 'Nueva reserva',
      message: 'Ana · 10:00',
      color: 'info',
      icon: 'mdi-calendar-plus',
    });
    uiStore.showEventNotification('waitlist_offer', {
      title: 'Lista de espera',
      message: 'Luis entró a la cola',
      color: 'info',
    });
    uiStore.showEventNotification('booking_pending_approval', {
      title: 'Pendiente de aprobación',
      message: 'María · 11:30',
      color: 'warning',
    });
    uiStore.showEventNotification('some_other_event', { message: 'No debe aparecer' });

    expect(uiStore.toasts.map((item) => item.title)).toEqual([
      'Pendiente de aprobación',
      'Lista de espera',
      'Nueva reserva',
    ]);
    expect(uiStore.toasts).toHaveLength(3);

    await nextTick();
    expect(wrapper.findAll('.app-toast')).toHaveLength(3);

    wrapper.unmount();
  });
});
