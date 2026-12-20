import { SetMetadata } from "@nestjs/common";

export const IS_ADMIN_ONLY_KEY = "isAdminOnly";
/** The route is for the install's admins only; members get 403. */
export const AdminOnly = () => SetMetadata(IS_ADMIN_ONLY_KEY, true);
