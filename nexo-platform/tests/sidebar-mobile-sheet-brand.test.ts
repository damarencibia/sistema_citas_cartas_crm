import { describe, expect, it, vi } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import SidebarMobileSheet from '../src/shared/components/sidebar/SidebarMobileSheet.vue';

vi.mock('@/shared/stores/workspace.store', () => ({
  useWorkspaceStore: () => ({ canSwitch: false }),
}));

vi.mock('@/shared/composables/useSidebarNav', () => ({
  useSidebarNav: () => ({
    modules: [],
    activeModuleKey: '',
    isActiveOption: () => false,
  }),
}));

vi.mock('@/shared/components/sidebar/useSidebarIdentity', () => ({
  useSidebarIdentity: () => ({
    tenantName: 'Nexo',
    tenantInitial: 'N',
    tenantLogo: '',
    tenantSlug: 'nexo',
    isTenantActive: true,
    roleLabel: 'Admin',
    tenantPrimary: '#123456',
  }),
}));

describe('SidebarMobileSheet · enfasis', () => {
  it('inyecta `--sb-brand` del tenant en el panel mobile', () => {
    const wrapper = shallowMount(SidebarMobileSheet, {
      props: { visible: true },
      global: {
        stubs: {
          VBottomSheet: { template: '<div><slot /></div>' },
        },
      },
    });

    const style = wrapper.get('.sb-sheet__panel').attributes('style') ?? '';
    expect(style).toContain('--sb-brand');
    expect(style).toContain('#123456');
  });
});
