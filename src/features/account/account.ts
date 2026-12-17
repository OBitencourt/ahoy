import { changePassword } from "@/src/lib/auth-client";
import { api, uploadPhoto } from "@/src/lib/client";
import type { PasswordFormData, ProfileFormData } from "@/src/utils/profile";
export async function saveProfile(data: ProfileFormData, file: File | null) {
  await api("account", {
    data,
    photo: file ? await uploadPhoto(file) : undefined,
  });
}
export async function savePassword(data: PasswordFormData) {
  const result = await changePassword({
    currentPassword: data.currentPassword,
    newPassword: data.newPassword,
  });
  if (result.error) throw new Error(result.error.message);
}
export async function savePreferences(data: Record<string, boolean>) {
  await api("preferences", data);
}
