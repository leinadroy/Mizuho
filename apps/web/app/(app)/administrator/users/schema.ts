import { z } from "zod";

/** Form user aplikasi lama; panjang maksimum mengikuti kolom mc_mst_users. */
const common = {
  role: z.string().min(1, "Role wajib dipilih."),
  email: z.union([z.literal(""), z.literal("-"), z.string().trim().max(100, "Maksimal 100 karakter.").email("Format email tidak valid.")]),
  mobilePhone: z.string().trim().max(100, "Maksimal 100 karakter."),
  jabatan: z.string().trim().max(80, "Maksimal 80 karakter."),
  spvNik: z.string(),
};

export const createUserSchema = z.object({ nik: z.string().min(1, "Karyawan wajib dipilih."), ...common });
export const updateUserSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(120, "Maksimal 120 karakter."),
  branchId: z.string().min(1, "Cabang wajib dipilih."),
  active: z.boolean(),
  ...common,
});

export type CreateUserValues = z.infer<typeof createUserSchema>;
export type UpdateUserValues = z.infer<typeof updateUserSchema>;
