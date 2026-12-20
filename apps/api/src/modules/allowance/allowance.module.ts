import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { AllowanceController } from "./presentation/controllers/allowance.controller";
import { MONTHLY_ALLOWANCE_DAO } from "./application/daos/monthly-allowance.dao.interface";
import { PrismaMonthlyAllowanceDao } from "./infrastructure/daos/prisma-monthly-allowance.dao";
import { GetMonthlyAllowanceUseCase } from "./application/queries/get-monthly-allowance.use-case";

@Module({
  controllers: [AllowanceController],
  imports: [UnitOfWorkModule],
  providers: [
    { provide: MONTHLY_ALLOWANCE_DAO, useClass: PrismaMonthlyAllowanceDao },
    GetMonthlyAllowanceUseCase,
  ],
})
export class AllowanceModule {}
