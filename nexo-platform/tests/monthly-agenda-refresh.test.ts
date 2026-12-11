import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { RefreshCw } from 'lucide-vue-next';
import MonthlyAgendaBoard from '../src/modules/appointments/components/MonthlyAgendaBoard.vue';

function mountBoard(refreshing = false) {
  return shallowMount(MonthlyAgendaBoard, {
    props: {
      monthAnchor: '2026-12-11',
      dates: [],
      bookings: [],
      selectedDate: null,
      loading: false,
      refreshing,
    },
  });
}

describe('MonthlyAgendaBoard · refresh', () => {
  it('usa `RefreshCw` de Lucide y conserva accesibilidad', () => {
    const wrapper = mountBoard();
    const icon = wrapper.findComponent(RefreshCw);

    expect(icon.exists()).toBe(true);
    expect(icon.attributes('size')).toBe('18');
    expect(icon.attributes('stroke-width')).toBe('1.8');
    expect(icon.attributes('aria-hidden')).toBe('true');
    expect(wrapper.html()).not.toContain('mdi-refresh');

    const button = wrapper.get('.mab__refresh');
    expect(button.attributes('aria-label')).toBe('Volver a sincronizar los turnos');
    expect(button.attributes('title')).toBe('Volver a sincronizar los turnos');
  });

  it('oculta el icono mientras `refreshing`, sin duplicar spinner', () => {
    const wrapper = mountBoard(true);
    expect(wrapper.findComponent(RefreshCw).exists()).toBe(false);
    expect(wrapper.get('.mab__refresh').attributes('loading')).toBe('true');
  });

  it('emite `refresh` al pulsar', async () => {
    const wrapper = mountBoard();
    await wrapper.get('.mab__refresh').trigger('click');
    expect(wrapper.emitted('refresh')).toHaveLength(1);
  });
});
