import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AgendaWorkspacePanel from '@/modules/appointments/components/AgendaWorkspacePanel.vue';
import type { Booking, DailyExtra } from '@/modules/appointments/types/booking.types';

const today = new Date().toISOString().slice(0, 10);

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    date: today,
    employee_id: 'e1',
    status: 'confirmed',
    start_time: '10:00:00',
    customer_name: 'Ana',
    service: { name: 'Corte', price: 150000, currency: 'CUP' },
    ...overrides,
  } as unknown as Booking;
}

function extra(): DailyExtra {
  return {
    id: 'x1',
    date: today,
    employee_id: 'e1',
    created_at: `${today}T09:00:00`,
    customer_name: 'Luis',
    service: { name: 'Barba', price: 50000, currency: 'CUP' },
  } as unknown as DailyExtra;
}

function mountPanel(props: Record<string, unknown> = {}) {
  return mount(AgendaWorkspacePanel, {
    props: {
      selectedDate: today,
      bookings: [booking()],
      closedDates: [],
      employeeId: 'e1',
      tenantId: 't1',
      canClose: true,
      allowFutureClose: true,
      extras: [],
      ...props,
    },
    global: {
      stubs: {
        'v-icon': true,
        AgendaDayCard: { template: '<div class="day-card" />' },
        PanelExtrasComposer: { template: '<div class="extras-composer" />' },
      },
    },
  });
}

describe('AgendaWorkspacePanel · cierre integrado', () => {
  it('muestra las pestañas y el estado en curso', () => {
    const wrapper = mountPanel();
    const text = wrapper.text();

    expect(text).toContain('Día');
    expect(text).toContain('Cierre');
    expect(text).toContain('En curso');
    expect(text).toContain('Revisar pendientes · 1');
    expect(wrapper.find('.awp__tab--active').text()).toContain('Día');
  });

  it('marca todas las citas pendientes', async () => {
    const wrapper = mountPanel();

    await wrapper.find('.awp__bulk').trigger('click');

    const emitted = wrapper.emitted('mark-all-attended');
    expect(emitted).toBeTruthy();
    expect((emitted?.[0]?.[0] as Booking[]).length).toBe(1);
  });

  it('filtra la lista del día por estado', async () => {
    const wrapper = mountPanel({
      bookings: [
        booking({ id: 'b1', status: 'confirmed' }),
        booking({ id: 'b2', status: 'completed', customer_name: 'Bea' }),
        booking({ id: 'b3', status: 'no_show', customer_name: 'Carla' }),
      ],
      extras: [extra()],
    });

    expect(wrapper.findAll('.day-card')).toHaveLength(4);

    const pending = wrapper.findAll('.awp__filter').find((b) => b.text().includes('Pendientes'));
    await pending?.trigger('click');
    expect(wrapper.findAll('.day-card')).toHaveLength(1);

    const attended = wrapper.findAll('.awp__filter').find((b) => b.text().includes('Asistieron'));
    await attended?.trigger('click');
    expect(wrapper.findAll('.day-card')).toHaveLength(2);

    const noShow = wrapper.findAll('.awp__filter').find((b) => b.text().includes('No asistieron'));
    await noShow?.trigger('click');
    expect(wrapper.findAll('.day-card')).toHaveLength(1);
  });

  it('muestra el resumen completo en la pestaña Cierre', async () => {
    const wrapper = mountPanel({
      bookings: [booking({ status: 'completed' })],
      extras: [extra()],
    });

    await wrapper.findAll('.awp__tab')[1]?.trigger('click');

    const text = wrapper.text();
    expect(text).toContain('Total del día');
    expect(text).toContain('Servicios realizados');
    expect(text).toContain('Ingresos por programadas');
    expect(text).toContain('Ingresos por extras');
    expect(text).toContain('Corte');
    expect(text).toContain('Barba');
    expect(text).toContain('Listo para cerrar');
    expect(text).toContain('Cerrar día');
  });

  it('pide confirmación antes de cerrar el día', async () => {
    const wrapper = mountPanel({
      bookings: [booking({ status: 'completed' })],
    });

    const primary = wrapper.find('.awp__cta');
    expect(primary.text()).toContain('Cerrar día');

    await primary.trigger('click');

    expect(wrapper.text()).toContain('¿Cerrar el día?');
    expect(wrapper.text()).toContain('Confirmar cierre');
  });

  it('un día cerrado abre Cierre y permite reabrirlo', async () => {
    const wrapper = mountPanel({
      closedDates: [today],
      bookings: [booking({ status: 'completed' })],
    });

    expect(wrapper.find('.awp__tab--active').text()).toContain('Cierre');
    expect(wrapper.text()).toContain('Cierre registrado');

    const reopen = wrapper.findAll('.awp__secondary').find((b) => b.text().includes('Reabrir cierre'));
    await reopen?.trigger('click');

    expect(wrapper.text()).toContain('¿Reabrir el cierre para hacer ajustes?');
  });

  it('no renderiza dos veces la misma cita cancelada con oferta', () => {
    const cancelled = booking({ id: 'cancelled-with-offer', status: 'cancelled' });
    const wrapper = mountPanel({
      bookings: [cancelled],
      cancelledBookingsWithOffers: [cancelled],
    });

    expect(wrapper.findAll('.day-card')).toHaveLength(1);
  });

  it('las citas canceladas no bloquean el cierre', async () => {
    const wrapper = mountPanel({
      bookings: [
        booking({ id: 'b1', status: 'completed' }),
        booking({ id: 'b2', status: 'cancelled', customer_name: 'Cancelada' }),
      ],
    });

    await wrapper.findAll('.awp__tab')[1]?.trigger('click');

    const kpis = wrapper.findAll('.awp__kpi-value').map((node) => node.text());
    expect(kpis[0]).toBe('1');
    expect(kpis[1]).toBe('0');
    expect(wrapper.text()).toContain('Cerrar día');
    expect(wrapper.text()).not.toContain('Revisar pendientes');
  });
});
