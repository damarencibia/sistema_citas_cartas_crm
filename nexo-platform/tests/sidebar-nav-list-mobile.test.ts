import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import SidebarNavList from '../src/shared/components/sidebar/SidebarNavList.vue';
import type { SidebarModule } from '../src/shared/composables/useSidebarModules';

const modules: SidebarModule[] = [
  {
    key: 'settings',
    title: 'Configuración',
    icon: 'mdi-cog-outline',
    to: '/settings',
    options: [{ title: 'Mi Cuenta', icon: 'mdi-account-outline', to: '/settings/account' }],
  },
];

function mountMobileNav() {
  return mount(SidebarNavList, {
    props: {
      modules,
      expanded: true,
      activeModuleKey: '',
      isActiveOption: () => false,
      variant: 'sheet',
    },
    global: {
      stubs: {
        VTooltip: {
          template: '<div><slot name="activator" :props="{}" /></div>',
        },
      },
    },
  });
}

describe('SidebarNavList · mobile', () => {
  it('usa un solo chevron rotativo para grupos', async () => {
    const wrapper = mountMobileNav();
    const group = wrapper.get('.sb-nav__group');
    const arrow = wrapper.get('.sb-nav__group-arrow');

    expect(arrow.text()).toContain('mdi-chevron-right');
    expect(arrow.text()).not.toContain('mdi-chevron-down');
    expect(arrow.find('[aria-hidden="true"]').exists()).toBe(true);
    expect(arrow.html()).not.toContain('text-faint');

    await group.trigger('click');
    expect(group.attributes('aria-expanded')).toBe('true');
    expect(arrow.text()).toContain('mdi-chevron-right');
    expect(arrow.text()).not.toContain('mdi-chevron-down');
  });
});
