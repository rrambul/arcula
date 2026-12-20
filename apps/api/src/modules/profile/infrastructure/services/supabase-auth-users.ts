import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient } from "@supabase/supabase-js";
import type { IAuthUsers } from "../../domain/repositories/auth-users.interface";

@Injectable()
export class SupabaseAuthUsers implements IAuthUsers {
  private readonly supabase: ReturnType<typeof createClient>;

  constructor(config: ConfigService) {
    const url = config.getOrThrow<string>("SUPABASE_URL");
    const key = config.getOrThrow<string>("SUPABASE_SERVICE_ROLE_KEY");
    this.supabase = createClient(url, key);
  }

  async delete(userId: string): Promise<void> {
    const { error } = await this.supabase.auth.admin.deleteUser(userId);
    // 404: an earlier attempt already deleted it, and a retry must not fail on that.
    if (error && error.status !== 404) {
      throw new Error(`Failed to delete auth user: ${error.message}`);
    }
  }
}
