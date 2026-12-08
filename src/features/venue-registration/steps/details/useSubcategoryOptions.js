import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '@/services/adminApi';
import { customCategoryOf } from '@/constants/subcategories';

/**
 * useSubcategoryOptions — the shared custom sub-categories the Register
 * Venues / All venues forms offer next to the built-in lists. The super
 * admin sees APPROVED and PENDING names (GET /api/admin/subcategories);
 * picking a pending one approves it when the venue is submitted. Rejected
 * names are not offered. The vendor portal has its own copy of this hook
 * (approved names only).
 *
 * `sharedFor(type)` → [{ name, status }] for a wizard venue type.
 */
export default function useSubcategoryOptions() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let alive = true;
    adminApi.listSubcategories()
      .then((res) => {
        const data = Array.isArray(res?.subCategories) ? res.subCategories : [];
        if (alive) setRows(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const sharedFor = useCallback(
    (type) => {
      const category = customCategoryOf(type);
      return rows
        .filter((r) => r.category === category && r.status !== 'rejected')
        .map((r) => ({ name: r.name, status: r.status }));
    },
    [rows],
  );
  return { sharedFor };
}
