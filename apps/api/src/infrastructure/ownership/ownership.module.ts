import { Global, Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../unit-of-work/unit-of-work.module";
import { OwnedRefsService } from "./owned-refs.service";

/**
 * Global so every feature module can inject OwnedRefsService; the feature
 * modules that depend on it still import it explicitly so they compile in
 * isolation (e.g. in tests) without relying on app.module.ts.
 */
@Global()
@Module({
  imports: [UnitOfWorkModule],
  providers: [OwnedRefsService],
  exports: [OwnedRefsService],
})
export class OwnershipModule {}
