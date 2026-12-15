// Definisi menu tunggal: sidebar (web), matriks hak akses role, dan guard menu (api).
// Item `always` selalu tersedia bagi user yang login dan tidak masuk matriks.

export interface MenuLeaf {
  key: string;
  label: string;
  href: string;
  icon?: string;
  always?: boolean;
}

export interface MenuGroup {
  label: string;
  icon: string;
  children: MenuLeaf[];
}

export type MenuEntry = MenuLeaf | MenuGroup;

export const isGroup = (m: MenuEntry): m is MenuGroup => 'children' in m;

export const MENU: MenuEntry[] = [
  { key: 'home', label: 'Home', icon: 'home', href: '/', always: true },
  {
    label: 'Dashboard',
    icon: 'chart',
    children: [
      { key: 'dashboard-target', label: 'Daily Target', href: '/dashboard/target' },
      { key: 'dashboard-performance', label: 'Collector Performance', href: '/dashboard/performance' },
      { key: 'dashboard-lkh-history', label: 'LKH History', href: '/dashboard/lkh-history' },
      { key: 'dashboard-daily-monitoring', label: 'Daily Monitoring', href: '/dashboard/daily-monitoring' },
      { key: 'dashboard-national', label: 'National Monitoring', href: '/dashboard/national' },
    ],
  },
  {
    label: 'Supervisor',
    icon: 'clipboard',
    children: [
      { key: 'collector-monitoring', label: 'Collector Monitoring', href: '/supervisor/collector-monitoring' },
      { key: 'approve-lkh', label: 'Approve LKH', href: '/supervisor/approve-lkh' },
      { key: 'approve-cc', label: 'Approve CC', href: '/supervisor/approve-cc' },
      { key: 'approve-skt', label: 'Approve SKT', href: '/supervisor/approve-skt' },
      { key: 'collector-position', label: 'Collector Position', href: '/supervisor/collector-position' },
      { key: 'documents', label: 'Documents', href: '/supervisor/documents' },
      { key: 'cancel-receipt', label: 'Cancel Kwitansi', href: '/supervisor/cancel-receipt' },
    ],
  },
  {
    label: 'Cashier',
    icon: 'wallet',
    children: [{ key: 'cashier-reconcile', label: 'Reconcile', href: '/cashier/reconcile' }],
  },
  {
    label: 'Report',
    icon: 'file',
    children: [
      { key: 'report-lkh', label: 'LKH Report', href: '/reports/lkh' },
      { key: 'report-assignment', label: 'Assignment Report', href: '/reports/assignment' },
      { key: 'report-documents', label: 'Sent Documents', href: '/reports/sent-documents' },
      { key: 'report-location', label: 'Field Collector Location', href: '/reports/collector-location' },
      { key: 'report-photo-location', label: 'Location Photo', href: '/reports/location-photo' },
      { key: 'report-photo-cc', label: 'CC Photo', href: '/reports/cc-photo' },
      { key: 'report-photo-skt', label: 'SKT Photo', href: '/reports/skt-photo' },
    ],
  },
  {
    label: 'Administrator',
    icon: 'settings',
    children: [
      { key: 'legacy-users', label: 'User Access Manager', href: '/administrator/users' },
      { key: 'arh', label: 'Area Recovery Head', href: '/administrator/arh' },
      { key: 'cancel-approve', label: 'Cancel Approve', href: '/administrator/cancel-approve' },
    ],
  },
  { key: 'mobile-setup', label: 'Mobile Setup', icon: 'phone', href: '/mobile-setup' },
  {
    label: 'Data',
    icon: 'table',
    children: [{ key: 'test', label: 'Test Database', href: '/test' }],
  },
  {
    label: 'Security',
    icon: 'shield',
    children: [
      { key: 'users', label: 'Users', href: '/security/users' },
      { key: 'roles', label: 'Role', href: '/security/roles' },
      { key: 'role-access', label: 'Hak Akses Role', href: '/security/role-access' },
      { key: 'write-switches', label: 'Saklar Approve', href: '/security/write-switches' },
    ],
  },
  {
    label: 'Account',
    icon: 'user',
    children: [
      { key: 'password', label: 'Change Password', href: '/account/password', always: true },
      { key: 'logout', label: 'Logout', href: '/logout', always: true },
    ],
  },
];

export interface MatrixItem extends MenuLeaf {
  group: string;
}

export const MENU_ITEMS: MatrixItem[] = MENU.flatMap((m) =>
  isGroup(m) ? m.children.map((c) => ({ ...c, group: m.label })) : [{ ...m, group: '' }],
);

/** Menu yang diatur lewat matriks hak akses (tanpa item `always`). */
export const MATRIX_ITEMS: MatrixItem[] = MENU_ITEMS.filter((i) => !i.always);
export const MATRIX_KEYS: string[] = MATRIX_ITEMS.map((i) => i.key);
