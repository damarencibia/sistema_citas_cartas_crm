import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useEmployeeStore } from '../stores/employee.store';

/**
 * Resuelve la fila de empleado vinculada al usuario autenticado.
 * Es la fuente de verdad para saber si puede editar datos autogestionados:
 * perfil, horario, excepciones, servicios y políticas de reserva.
 */
export function useOwnEmployee() {
  const authStore = useAuthStore();
  const employeeStore = useEmployeeStore();
  const ownEmployeeId = ref<string | null>(null);
  const resolving = ref(false);

  const ownEmployee = computed(
    () => employeeStore.employees.find((e) => e.id === ownEmployeeId.value) ?? null,
  );

  function findOwnEmployee() {
    const userId = authStore.user?.id;
    if (!userId) return null;
    return (
      employeeStore.employees.find(
        (e) => e.user_id === userId || e.supabase_user_id === userId,
      ) ?? null
    );
  }

  async function resolveOwnEmployeeId(force = false): Promise<string | null> {
    if (!force && ownEmployeeId.value) return ownEmployeeId.value;

    let match = findOwnEmployee();
    if (!match) {
      resolving.value = true;
      try {
        await employeeStore.fetchEmployeesWithRoles();
        match = findOwnEmployee();
      } finally {
        resolving.value = false;
      }
    }

    ownEmployeeId.value = match?.id ?? null;
    return ownEmployeeId.value;
  }

  watch(
    () => authStore.user?.id,
    async (userId) => {
      ownEmployeeId.value = null;
      if (userId) await resolveOwnEmployeeId(true);
    },
  );

  return {
    ownEmployee,
    ownEmployeeId,
    resolving,
    resolveOwnEmployeeId,
  };
}
