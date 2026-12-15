// Saklar buka/kunci fitur approve yang menulis ke database aplikasi lama (disimpan di tabel AppWriteSwitch).

export const WRITE_SWITCH_FEATURES = ['approve-lkh', 'approve-cc', 'approve-skt'] as const;
export type WriteSwitchFeature = (typeof WRITE_SWITCH_FEATURES)[number];

export const WRITE_SWITCH_INFO: Record<WriteSwitchFeature, { label: string; effect: string }> = {
  'approve-lkh': {
    label: 'Approve LKH',
    effect: 'App_Status = APP dan Data_Status = HOLD di vmf_in_lkh_header; job lama lalu mengirim LKH ke sistem inti.',
  },
  'approve-cc': {
    label: 'Approve CC',
    effect: 'Val_Status = VAL dan Data_Status = HOLD di vmf_in_cc_detail; VMF_INBOUND_CC lalu mengirim CC ke sistem inti.',
  },
  'approve-skt': {
    label: 'Approve SKT',
    effect: 'Val_Status = VAL dan Data_Status = HOLD di vmf_in_skt_collateral; VMF_INBOUND_COLLATERAL lalu mengirimnya ke sistem inti.',
  },
};

export interface WriteSwitchRow {
  feature: WriteSwitchFeature;
  label: string;
  effect: string;
  isOpen: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}
