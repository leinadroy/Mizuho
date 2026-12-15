import { z } from "zod";

/** Form Edit data karyawan ARH; panjang maksimum mengikuti kolom mc_mst_users. */
export const arhProfileSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(120, "Maksimal 120 karakter."),
  email: z.union([z.literal(""), z.literal("-"), z.string().trim().max(100, "Maksimal 100 karakter.").email("Format email tidak valid.")]),
  branchId: z.string().min(1, "Cabang wajib dipilih."),
  mobilePhone: z.string().trim().max(100, "Maksimal 100 karakter."),
  jabatan: z.string().trim().max(80, "Maksimal 80 karakter."),
  active: z.boolean(),
});

export type ArhProfileValues = z.infer<typeof arhProfileSchema>;
